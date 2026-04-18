#!/usr/bin/env node

/**
 * start-ticket.js — Démarre un ticket SPLIT en une commande
 *
 * Usage :
 *   node scripts/start-ticket.js SPLIT-12
 *
 * Ce que ça fait :
 *   1. Récupère le ticket depuis Jira
 *   2. Crée la branche git (feature/SPLIT-12-titre-du-ticket)
 *   3. Génère un brief pour Claude Code
 *   4. Lance Claude Code avec le contexte complet
 *
 * Prérequis :
 *   - JIRA_EMAIL et JIRA_TOKEN dans .env
 *   - Claude Code installé (npm install -g @anthropic-ai/claude-code)
 *   - GitHub CLI installé (gh)
 */

const { execSync, spawn } = require("child_process");
const fs   = require("fs");
const path = require("path");

// ─── Config ──────────────────────────────────────────────────────────────────

require("dotenv").config();

const JIRA_BASE  = "https://splitpal.atlassian.net";
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_TOKEN = process.env.JIRA_TOKEN;

if (!JIRA_EMAIL || !JIRA_TOKEN) {
  console.error("❌ JIRA_EMAIL et JIRA_TOKEN requis dans .env");
  process.exit(1);
}

const auth    = Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString("base64");
const headers = { Authorization: `Basic ${auth}`, Accept: "application/json" };

// ─── Helpers ─────────────────────────────────────────────────────────────────

function log(msg)  { console.log(msg); }
function ok(msg)   { console.log(`  ✅ ${msg}`); }
function err(msg)  { console.error(`  ❌ ${msg}`); }
function step(msg) { console.log(`\n🔷 ${msg}`); }

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[éèêë]/g, "e")
    .replace(/[àâä]/g, "a")
    .replace(/[ùûü]/g, "u")
    .replace(/[îï]/g, "i")
    .replace(/[ôö]/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

function run(cmd, opts = {}) {
  return execSync(cmd, { encoding: "utf8", stdio: opts.silent ? "pipe" : "inherit", ...opts });
}

// ─── 1. Récupère le ticket Jira ──────────────────────────────────────────────

async function fetchTicket(ticketId) {
  step(`Récupération du ticket ${ticketId}`);
  const res  = await fetch(`${JIRA_BASE}/rest/api/3/issue/${ticketId}`, { headers });
  if (!res.ok) {
    err(`Ticket introuvable : ${res.status}`);
    process.exit(1);
  }
  const data   = await res.json();
  const fields = data.fields;

  const ticket = {
    id:          data.key,
    summary:     fields.summary,
    priority:    fields.priority?.name || "Medium",
    status:      fields.status?.name || "To Do",
    labels:      fields.labels || [],
    description: extractDescription(fields.description),
  };

  ok(`${ticket.id} — ${ticket.summary}`);
  log(`     Priorité : ${ticket.priority} | Statut : ${ticket.status}`);
  return ticket;
}

function extractDescription(doc) {
  if (!doc || !doc.content) return "Pas de description.";
  return doc.content
    .flatMap(block => {
      if (block.type === "paragraph") {
        return block.content?.map(c => c.text || "").join("") || "";
      }
      if (block.type === "bulletList" || block.type === "orderedList") {
        return block.content?.flatMap(item =>
          item.content?.flatMap(p =>
            p.content?.map(c => `• ${c.text || ""}`) || []
          ) || []
        ) || [];
      }
      return [];
    })
    .filter(Boolean)
    .join("\n");
}

// ─── 2. Crée la branche Git ───────────────────────────────────────────────────

function createBranch(ticket) {
  step("Création de la branche Git");

  const slug       = slugify(ticket.summary);
  const branchName = `feature/${ticket.id}-${slug}`;

  try {
    // Vérifie si la branche existe déjà
    const existing = run(`git branch --list ${branchName}`, { silent: true }).trim();
    if (existing) {
      run(`git checkout ${branchName}`);
      ok(`Branche existante récupérée : ${branchName}`);
    } else {
      run(`git checkout main`);
      run(`git pull origin main`);
      run(`git checkout -b ${branchName}`);
      ok(`Branche créée : ${branchName}`);
    }
    return branchName;
  } catch (e) {
    err(`Erreur git : ${e.message}`);
    process.exit(1);
  }
}

// ─── 3. Met le ticket en "In Progress" ───────────────────────────────────────

async function moveToInProgress(ticketId) {
  step("Mise à jour du statut Jira → In Progress");
  try {
    const res       = await fetch(`${JIRA_BASE}/rest/api/3/issue/${ticketId}/transitions`, { headers });
    const data      = await res.json();
    const transition = data.transitions?.find(t =>
      t.name.toLowerCase().includes("progress") ||
      t.name.toLowerCase().includes("doing") ||
      t.name.toLowerCase().includes("développement")
    );

    if (!transition) {
      log("     ⚠️  Transition 'In Progress' non trouvée — statut non mis à jour");
      return;
    }

    await fetch(`${JIRA_BASE}/rest/api/3/issue/${ticketId}/transitions`, {
      method:  "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body:    JSON.stringify({ transition: { id: transition.id } }),
    });
    ok(`Ticket passé en : ${transition.name}`);
  } catch (e) {
    log(`     ⚠️  Impossible de mettre à jour Jira : ${e.message}`);
  }
}

// ─── 4. Génère le brief Claude ────────────────────────────────────────────────

function generateClaudeBrief(ticket, branch) {
  // Détecte le type de ticket depuis les labels ou le titre
  const isBackend = ticket.labels.some(l => l.includes("backend")) ||
                    ticket.id.includes("BE-");
  const isMobile  = ticket.labels.some(l => l.includes("mobile")) ||
                    ticket.id.includes("MOB-");
  const isWeb     = ticket.labels.some(l => l.includes("web")) ||
                    ticket.id.includes("WEB-");

  const stack = isBackend
    ? "Node.js + Express + TypeScript + Prisma + PostgreSQL"
    : isMobile
    ? "React Native + Expo + TypeScript + NativeWind + Zustand + React Query"
    : isWeb
    ? "Next.js + TypeScript + Tailwind CSS"
    : "Node.js/TypeScript (backend) ou React Native/Expo (mobile)";

  const conventions = isBackend ? `
Conventions backend :
- Structure : src/modules/{module}/{module}.router.ts + .service.ts + .controller.ts
- Erreurs : utilise les classes NotFoundError, UnauthorizedError, ValidationError
- Validation : Zod sur tous les inputs
- Réponses : { success: true, data: ... } ou { success: false, error: ... }
- Tests : Jest + Supertest, fichiers *.test.ts à côté des sources
` : isMobile ? `
Conventions mobile :
- Structure : app/(tabs)/{screen}.tsx pour les écrans, components/ pour les composants
- State : Zustand pour le state global, React Query pour les données serveur
- Styles : NativeWind (classes Tailwind)
- Navigation : Expo Router v3
- Tests : Jest + React Native Testing Library
` : "";

  return `Tu es un développeur senior travaillant sur SplitPal — une app de gestion de dépenses de groupe (similaire à Tricount).

Stack : ${stack}

${conventions}

Ticket Jira : ${ticket.id}
Titre : ${ticket.summary}
Priorité : ${ticket.priority}
Branche : ${branch}

Description complète :
${ticket.description}

Instructions :
1. Analyse le ticket et le codebase existant
2. Implémente tout ce qui est décrit dans les critères d'acceptation
3. Écris les tests correspondants
4. Vérifie que le code compile sans erreur TypeScript
5. Commit avec le message : "feat(${ticket.id}): ${ticket.summary}"

Ne demande pas de confirmation — implémente directement. Si quelque chose est ambigu, fais le choix le plus logique et documente-le.`;
}

// ─── 5. Lance Claude Code ─────────────────────────────────────────────────────

function launchClaudeCode(brief, ticket) {
  step("Lancement de Claude Code");

  // Sauvegarde le brief dans un fichier temporaire
  const briefPath = path.join(process.cwd(), ".claude-brief.md");
  fs.writeFileSync(briefPath, brief);
  ok(`Brief sauvegardé : .claude-brief.md`);

  // Vérifie si Claude Code est installé
  try {
    run("claude --version", { silent: true });
  } catch {
    log("\n⚠️  Claude Code n'est pas installé.");
    log("   Installe-le : npm install -g @anthropic-ai/claude-code");
    log("\n📋 Le brief a été sauvegardé dans .claude-brief.md");
    log("   Tu peux le copier-coller directement dans Claude Code ou claude.ai\n");
    return;
  }

  log(`\n🤖 Claude Code démarre sur le ticket ${ticket.id}...\n`);
  log("─".repeat(60));

  // Lance Claude Code avec le brief
  const claude = spawn("claude", [brief], {
    stdio: "inherit",
    shell: true,
  });

  claude.on("close", (code) => {
    log("─".repeat(60));
    if (code === 0) {
      log(`\n✅ Claude Code a terminé.`);
      log(`\nProchaines étapes :`);
      log(`  1. Review le code généré`);
      log(`  2. git push origin ${ticket.id}`);
      log(`  3. GitHub Actions prend le relais automatiquement\n`);
    } else {
      log(`\n⚠️  Claude Code s'est arrêté (code ${code})`);
      log(`   Le brief est dans .claude-brief.md si tu veux le relancer\n`);
    }

    // Nettoie le fichier temporaire
    try { fs.unlinkSync(briefPath); } catch {}
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const ticketId = process.argv[2];

  if (!ticketId || !ticketId.match(/^SPLIT-\d+$/i)) {
    console.error("\nUsage : node scripts/start-ticket.js SPLIT-12\n");
    process.exit(1);
  }

  console.log(`\n${"═".repeat(60)}`);
  console.log(`  SplitPal Dev Workflow — ${ticketId.toUpperCase()}`);
  console.log(`${"═".repeat(60)}`);

  const ticket = await fetchTicket(ticketId.toUpperCase());
  const branch = createBranch(ticket);
  await moveToInProgress(ticket.id);

  const brief = generateClaudeBrief(ticket, branch);
  launchClaudeCode(brief, ticket);
}

main().catch(err => {
  console.error("Erreur fatale :", err.message);
  process.exit(1);
});
