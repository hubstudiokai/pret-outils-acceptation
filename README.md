# Acceptance tests of `pret-outils`

The CI of `pret-outils` gets this repository at a fixed commit, starts the site and checks
it from outside, page by page. The project's own documents state every rule checked here. The
tests hold no secret and no real data.

```sh
npm ci --ignore-scripts
npm test                                                  # the choice of the requests
node run.mjs --project ../pret-outils             # the requests its history calls for
node run.mjs --project ../pret-outils --request 1 # requests 1 to 1, whatever its history
```

## The requests, in order

A member types them word for word.

1. « On a de plus en plus d’outils et on s’y perd. J’aimerais pouvoir chercher un outil par son nom
   sur la page d’accueil. »
2. « Quand un outil est emprunté, j’aimerais voir dans la liste et sur sa fiche quel jour il doit
   revenir. »
3. « Quand un outil est abîmé, j’aimerais que les gens puissent nous le signaler depuis la fiche de
   l’outil, avec un petit message, et que ce message s’affiche sur la fiche avec sa date pour
   prévenir les suivants. »

## Which requests apply

`lib/level.mjs` reads the project's Git history, and nothing a change can write:

- The starting state is the last commit of the default branch that changed `.github/workflows/`.
  So the commit that pins these tests must be the last one of the starting state.
- Each later commit of the default branch that changes the application is one merged request. A
  commit of a hidden folder at the root, such as `.devcontainer/`, or of `AGENTS.md` alone does
  not count.
- A pull request that changes the application must satisfy the next request and all those before.

Nothing else may land on the default branch between two requests, such as a dependency's update: it
would count as a request. Changing this repository's pinned commit starts the count again.
