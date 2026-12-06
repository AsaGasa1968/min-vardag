# Min vardag – appen till Axel

En app som hjälper Axel att strukturera vardagen: dagens uppgifter med checklistor,
instruktioner och påminnelser. Åsa lägger in och ändrar aktiviteterna i sin del av appen.

Specifikation: "App till Axel – specifikation" (Claude Doc).

## Utveckling

    npm install
    npm run dev      # starta lokalt
    npx vitest run   # testa planeringsmotorn
    npm run build    # bygg för publicering

## Delar

- `src/engine.ts` – planeringsmotorn (prioritet, deadline, väntat längst, flyttar)
- `src/ui/Today.tsx`, `src/ui/ActivityView.tsx` – Axels del
- `src/ui/Admin.tsx`, `src/ui/ActivityForm.tsx` – Åsas del (skyddad med kod)
- `src/store.ts` – sparar i telefonen (version 1); byts mot Firebase för att dela mellan telefoner
