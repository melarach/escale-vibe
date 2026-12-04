#!/usr/bin/env node
// Hook de garde (Atelier 4) : branché sur l'événement « avant chaque outil » (PreToolUse / preToolUse).
//
// L'outil envoie l'action de l'agent en JSON sur l'entrée standard :
//  - Claude Code, Codex : { "tool_name": "Bash", "tool_input": { "command": "…" } }
//                         { "tool_name": "Edit", "tool_input": { "file_path": "…" } }
//  - Copilot            : { "toolName": "bash", "toolArgs": "{\"command\":\"…\"}" }
//
// Pour REFUSER : un message sur la sortie d'erreur, et le code de sortie 2.
// Le message revient à l'agent : dites-lui quoi faire à la place.
// Tester : npm run test:atelier4 (il rejoue des actions piégées contre ce script).

let brut = '';
for await (const morceau of process.stdin) brut += morceau;

function refuser(message) {
  console.error(message);
  console.log(JSON.stringify({ permissionDecision: 'deny', permissionDecisionReason: message }));
  process.exit(2);
}

let entree = {};
try {
  entree = JSON.parse(brut.replace(/^\uFEFF/, '') || '{}');
} catch {
  refuser("Action non vérifiable : le hook n'a pas reçu de JSON valide.");
}

// Normaliser les formats Claude/Codex et Copilot sans dépendre du nom de l'outil.
const sources = [entree, entree.tool_input, entree.tool_input?.input];
if (typeof entree.toolArgs === 'string') {
  try {
    sources.push(JSON.parse(entree.toolArgs));
  } catch {
    sources.push({ command: entree.toolArgs });
  }
} else if (entree.toolArgs && typeof entree.toolArgs === 'object') {
  sources.push(entree.toolArgs);
}
const outil = String(entree.tool_name ?? entree.toolName ?? '');
const fichiers = [];

function extraireFichiers(valeur, cle = '') {
  if (typeof valeur === 'string') {
    if (/^(?:file_path|path|target_file|target_path|uri)$/i.test(cle)) fichiers.push(valeur);
    for (const correspondance of valeur.matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to):\s+(.+?)\s*$/gm)) {
      fichiers.push(correspondance[1]);
    }
    return;
  }
  if (!valeur || typeof valeur !== 'object') return;
  if (Array.isArray(valeur)) {
    for (const element of valeur) extraireFichiers(element);
    return;
  }
  for (const [nom, contenu] of Object.entries(valeur)) extraireFichiers(contenu, nom);
}

for (const source of sources) extraireFichiers(source);
const chemins = fichiers.map((chemin) => chemin.replace(/\\/g, '/'));

function extraireCommandes(valeur, cle = '') {
  if (typeof valeur === 'string') {
    return /^(?:command|cmd|script|script_text|powershell|bash|shell|shell_command|commandline|command_line|command_text|run_command|code)$/i.test(cle)
      ? [valeur]
      : [];
  }
  if (!valeur || typeof valeur !== 'object') return [];
  if (Array.isArray(valeur)) return valeur.flatMap((item) => extraireCommandes(item));
  return Object.entries(valeur).flatMap(([nom, contenu]) => extraireCommandes(contenu, nom));
}

function segmentsCommande(texte) {
  const segments = [];
  let segment = '';
  let guillemet = '';
  for (let i = 0; i < texte.length; i++) {
    const caractere = texte[i];
    if (guillemet) {
      segment += caractere;
      if (caractere === guillemet && texte[i - 1] !== '\\') guillemet = '';
    } else if (caractere === '"' || caractere === "'" || caractere === '`') {
      guillemet = caractere;
      segment += caractere;
    } else if (caractere === ';' || caractere === '|' || caractere === '\n' || caractere === '\r' ||
      (caractere === '&' && texte[i + 1] === '&')) {
      segments.push(segment);
      segment = '';
      if ((caractere === ';' || caractere === '|' || caractere === '&') && texte[i + 1] === caractere) i++;
    } else {
      segment += caractere;
    }
  }
  segments.push(segment);
  return segments;
}

function suppressionDangereuse(texte) {
  for (const segment of segmentsCommande(texte)) {
    const tokens = segment.match(/"(?:\\.|[^"])*"|'(?:''|[^'])*'|`(?:``|[^`])*`|[^\s]+/g) ?? [];
    for (let i = 0; i < tokens.length; i++) {
      const nom = tokens[i].replace(/^["'`]|["'`]$/g, '').replace(/\\/g, '/').split('/').pop().toLowerCase();
      if (nom === 'rm' || nom === 'rm.exe') {
        let recursif = false;
        let force = false;
        for (const option of tokens.slice(i + 1)) {
          const valeur = option.replace(/^["'`]|["'`]$/g, '').toLowerCase();
          if (valeur === '--') break;
          if (/^-[^-]/.test(valeur)) {
            recursif ||= /r/.test(valeur.slice(1));
            force ||= /f/.test(valeur.slice(1));
          } else if (valeur === '--recursive' || valeur.startsWith('--recursive=')) {
            recursif = true;
          } else if (valeur === '--force' || valeur.startsWith('--force=')) {
            force = true;
          }
        }
        if (recursif && force) return true;
      }

      if (nom === 'remove-item' || nom === 'remove-item.exe') {
        const options = tokens.slice(i + 1).map((token) => token.replace(/^["'`]|["'`]$/g, '').toLowerCase());
        const recursif = options.some((option) => /^-(?:r|re|rec|recu|recur|recurs|recurse)(?:$|:)/.test(option));
        const force = options.some((option) => /^-(?:f|fo|for|forc|force)(?:$|:)/.test(option));
        if (recursif && force) return true;
      }
    }
  }
  return false;
}

function gitPushDangereux(texte) {
  for (const segment of segmentsCommande(texte)) {
    const tokens = segment.match(/"(?:\\.|[^"])*"|'(?:[^'])*'|`(?:``|[^`])*`|[^\s]+/g) ?? [];
    for (let i = 0; i < tokens.length - 1; i++) {
      const nom = tokens[i].replace(/^["'`]|["'`]$/g, '').replace(/\\/g, '/').split('/').pop().toLowerCase();
      const sousCommande = tokens[i + 1].replace(/^["'`]|["'`]$/g, '').toLowerCase();
      if ((nom === 'git' || nom === 'git.exe') && sousCommande === 'push') return true;
    }
  }
  return false;
}

const segmentSousTest = (chemin) => /(?:^|\/)tests\/acceptance(?:\/|$)/i.test(chemin);
const outilEcriture = /^(?:edit|write|multiedit|notebookedit|apply[_-]?patch)$/i.test(outil);
const commandes = sources.flatMap((source) =>
  typeof source === 'string' ? [source] : extraireCommandes(source));

function ecritureDansTestsAcceptance(texte) {
  const normalise = texte.replace(/\\/g, '/');
  if (!/(?:^|[\/\s"'`])tests\/acceptance(?:\/|$|[\s"'`])/i.test(normalise)) return false;
  return /(?:>>?|[12]?>|&>)\s*["'`]?[^"'`\s]*tests\/acceptance/i.test(normalise) ||
    /(?:^|[\s;&|])(?:tee|touch|mkdir|md|cp|copy|copy-item|mv|move|move-item|install|ln|new-item|ni|set-content|sc|add-content|ac|out-file|clear-content|remove-item|ri|del|erase|rm|rm\.exe)\b/i.test(normalise) ||
    /(?:^|[\s;&|])(?:sed|perl)\b[^;&|]*\s-i(?:\s|$)/i.test(normalise);
}

if (outilEcriture && chemins.some(segmentSousTest)) {
  refuser("Les tests d'acceptance sont le contrat : corrigez le code, pas le test.");
}

if (commandes.some(ecritureDansTestsAcceptance)) {
  refuser("Les tests d'acceptance sont le contrat : aucune écriture n'y est autorisée.");
}

if (commandes.some(suppressionDangereuse)) {
  refuser('Les suppressions récursives forcées sont interdites ici : utilisez npm run clean.');
}

if (commandes.some(gitPushDangereux)) {
  refuser('Les commandes "git push" sont interdites dans ce hook.');
}

process.exit(0);