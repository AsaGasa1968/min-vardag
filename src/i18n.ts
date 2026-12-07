// Översättningar. Nyckeln är den svenska texten; {namn} byts mot värden.
// Aktiviteternas egna namn och steg översätts inte – de står som de skrevs in.
export type Lang = 'sv' | 'en' | 'de' | 'es'

export const LANGS: { code: Lang; flag: string; name: string; locale: string }[] = [
  { code: 'sv', flag: '🇸🇪', name: 'Svenska', locale: 'sv-SE' },
  { code: 'en', flag: '🇬🇧', name: 'English', locale: 'en-GB' },
  { code: 'de', flag: '🇩🇪', name: 'Deutsch', locale: 'de-DE' },
  { code: 'es', flag: '🇪🇸', name: 'Español', locale: 'es-ES' },
]

const KEY = 'axel-app-lang'
export const lang: Lang = (() => {
  try {
    const v = localStorage.getItem(KEY) as Lang | null
    if (v && LANGS.some((l) => l.code === v)) return v
  } catch { /* */ }
  return 'sv'
})()
export const locale = LANGS.find((l) => l.code === lang)!.locale

export function setLang(l: Lang) {
  localStorage.setItem(KEY, l)
  location.reload()
}

type Tr = Record<Exclude<Lang, 'sv'>, string>
const D: Record<string, Tr> = {
  // Navigering
  'Dag': { en: 'Day', de: 'Tag', es: 'Día' },
  'Vecka': { en: 'Week', de: 'Woche', es: 'Semana' },
  'Admin': { en: 'Admin', de: 'Admin', es: 'Admin' },
  'Föregående dag': { en: 'Previous day', de: 'Vorheriger Tag', es: 'Día anterior' },
  'Nästa dag': { en: 'Next day', de: 'Nächster Tag', es: 'Día siguiente' },
  'Föregående vecka': { en: 'Previous week', de: 'Vorherige Woche', es: 'Semana anterior' },
  'Nästa vecka': { en: 'Next week', de: 'Nächste Woche', es: 'Semana siguiente' },
  'Tillbaka till idag': { en: 'Back to today', de: 'Zurück zu heute', es: 'Volver a hoy' },
  'Tillbaka till den här veckan': { en: 'Back to this week', de: 'Zurück zu dieser Woche', es: 'Volver a esta semana' },
  'Vecka {n}': { en: 'Week {n}', de: 'Woche {n}', es: 'Semana {n}' },
  'Idag': { en: 'Today', de: 'Heute', es: 'Hoy' },
  '‹ Idag': { en: '‹ Today', de: '‹ Heute', es: '‹ Hoy' },
  'Språk': { en: 'Language', de: 'Sprache', es: 'Idioma' },
  // Dagen
  'Nu': { en: 'Now', de: 'Jetzt', es: 'Ahora' },
  'Börja': { en: 'Start', de: 'Los', es: 'Empezar' },
  'Pågår till {t}': { en: 'Until {t}', de: 'Bis {t}', es: 'Hasta las {t}' },
  'Den här har skjutits upp {n} gånger. Vad vill du göra?': { en: 'This has been postponed {n} times. What do you want to do?', de: 'Das wurde {n}-mal verschoben. Was möchtest du tun?', es: 'Se ha aplazado {n} veces. ¿Qué quieres hacer?' },
  'Planera in en annan dag': { en: 'Schedule another day', de: 'An einem anderen Tag einplanen', es: 'Planificar otro día' },
  'Ändra prioritet': { en: 'Change priority', de: 'Priorität ändern', es: 'Cambiar prioridad' },
  'Ta bort den': { en: 'Remove it', de: 'Entfernen', es: 'Quitarla' },
  '{name} togs bort.': { en: '{name} was removed.', de: '{name} wurde entfernt.', es: 'Se quitó {name}.' },
  'Ångra': { en: 'Undo', de: 'Rückgängig', es: 'Deshacer' },
  'Öppna': { en: 'Open', de: 'Öffnen', es: 'Abrir' },
  'Inte idag': { en: 'Not today', de: 'Nicht heute', es: 'Hoy no' },
  'Klar': { en: 'Done', de: 'Fertig', es: 'Hecho' },
  '✓ Klar': { en: '✓ Done', de: '✓ Fertig', es: '✓ Hecho' },
  'Inget planerat': { en: 'Nothing planned', de: 'Nichts geplant', es: 'Nada planeado' },
  'Inget planerat idag. Njut av dagen!': { en: 'Nothing planned today. Enjoy the day!', de: 'Heute ist nichts geplant. Genieß den Tag!', es: 'Nada planeado hoy. ¡Disfruta del día!' },
  'Inget blev avbockat den här dagen.': { en: 'Nothing was ticked off this day.', de: 'An diesem Tag wurde nichts abgehakt.', es: 'No se marcó nada este día.' },
  'Inget planerat den här dagen.': { en: 'Nothing planned this day.', de: 'An diesem Tag ist nichts geplant.', es: 'Nada planeado este día.' },
  '{name} har flyttats {n} gånger.': { en: '{name} has been moved {n} times.', de: '{name} wurde {n}-mal verschoben.', es: '{name} se ha movido {n} veces.' },
  'Gör den idag': { en: 'Do it today', de: 'Heute erledigen', es: 'Hacerlo hoy' },
  'Planera in den': { en: 'Schedule it', de: 'Einplanen', es: 'Planificarlo' },
  'Planera in': { en: 'Schedule', de: 'Einplanen', es: 'Planificar' },
  'Måste vara klar {when}': { en: 'Must be done {when}', de: 'Muss {when} fertig sein', es: 'Debe estar hecho {when}' },
  'Uppskjuten från {when}': { en: 'Postponed from {when}', de: 'Verschoben von {when}', es: 'Aplazado desde {when}' },
  'idag': { en: 'today', de: 'heute', es: 'hoy' },
  'imorgon': { en: 'tomorrow', de: 'morgen', es: 'mañana' },
  'igår': { en: 'yesterday', de: 'gestern', es: 'ayer' },
  // Aktivitet
  'Hittade inte uppgiften.': { en: 'Task not found.', de: 'Aufgabe nicht gefunden.', es: 'No se encontró la tarea.' },
  'Tillbaka': { en: 'Back', de: 'Zurück', es: 'Volver' },
  'Cirka {n} min': { en: 'About {n} min', de: 'Etwa {n} Min.', es: 'Unos {n} min' },
  'kl. {t}': { en: 'at {t}', de: 'um {t}', es: 'a las {t}' },
  'När du bockar av det här steget får du en påminnelse efter {n} minuter.': { en: 'When you tick off this step, you get a reminder after {n} minutes.', de: 'Wenn du diesen Schritt abhakst, bekommst du nach {n} Minuten eine Erinnerung.', es: 'Cuando marques este paso, recibirás un recordatorio en {n} minutos.' },
  'Klart kl. {t}. Du får en påminnelse.': { en: 'Ready at {t}. You will get a reminder.', de: 'Fertig um {t}. Du bekommst eine Erinnerung.', es: 'Listo a las {t}. Recibirás un recordatorio.' },
  'Väntetiden är slut – dags för nästa steg!': { en: 'Time is up – on to the next step!', de: 'Die Wartezeit ist vorbei – weiter zum nächsten Schritt!', es: '¡Se acabó la espera, al siguiente paso!' },
  'Nu är det klart': { en: 'All done now', de: 'Jetzt ist es fertig', es: 'Ya está listo' },
  'Om 1 timme': { en: 'In 1 hour', de: 'In 1 Stunde', es: 'En 1 hora' },
  'Om 30 minuter': { en: 'In 30 minutes', de: 'In 30 Minuten', es: 'En 30 minutos' },
  // Inloggning
  'Laddar…': { en: 'Loading…', de: 'Lädt…', es: 'Cargando…' },
  'Kontot {email} har inte tillgång till appen.': { en: 'The account {email} does not have access to the app.', de: 'Das Konto {email} hat keinen Zugriff auf die App.', es: 'La cuenta {email} no tiene acceso a la app.' },
  'Logga in med ett annat konto': { en: 'Sign in with another account', de: 'Mit einem anderen Konto anmelden', es: 'Iniciar sesión con otra cuenta' },
  'Logga in med ditt Google-konto för att se dagens planering.': { en: 'Sign in with your Google account to see today’s plan.', de: 'Melde dich mit deinem Google-Konto an, um den Tagesplan zu sehen.', es: 'Inicia sesión con tu cuenta de Google para ver el plan del día.' },
  'Logga in med Google': { en: 'Sign in with Google', de: 'Mit Google anmelden', es: 'Iniciar sesión con Google' },
  'Inloggningen misslyckades ({code}).': { en: 'Sign-in failed ({code}).', de: 'Anmeldung fehlgeschlagen ({code}).', es: 'Error al iniciar sesión ({code}).' },
  // Admin
  'Axels vy ›': { en: 'Axel’s view ›', de: 'Axels Ansicht ›', es: 'Vista de Axel ›' },
  'Översikt': { en: 'Overview', de: 'Übersicht', es: 'Resumen' },
  'Alla aktiviteter': { en: 'All activities', de: 'Alle Aktivitäten', es: 'Todas las actividades' },
  '‹ Alla aktiviteter': { en: '‹ All activities', de: '‹ Alle Aktivitäten', es: '‹ Todas las actividades' },
  'Behöver ditt beslut': { en: 'Needs your decision', de: 'Braucht deine Entscheidung', es: 'Necesita tu decisión' },
  'Inget just nu.': { en: 'Nothing right now.', de: 'Gerade nichts.', es: 'Nada por ahora.' },
  'Prioritet {n}': { en: 'Priority {n}', de: 'Priorität {n}', es: 'Prioridad {n}' },
  'Ta bort': { en: 'Delete', de: 'Löschen', es: 'Eliminar' },
  'Ja, ta bort': { en: 'Yes, delete', de: 'Ja, löschen', es: 'Sí, eliminar' },
  'Axels dag idag': { en: 'Axel’s day today', de: 'Axels Tag heute', es: 'El día de Axel hoy' },
  'kvar': { en: 'left', de: 'offen', es: 'pendiente' },
  '"Inte idag": {name}': { en: '"Not today": {name}', de: '"Nicht heute": {name}', es: '"Hoy no": {name}' },
  'Den här veckan': { en: 'This week', de: 'Diese Woche', es: 'Esta semana' },
  '{done} gjorda uppgifter · {missed} missade': { en: '{done} tasks done · {missed} missed', de: '{done} Aufgaben erledigt · {missed} verpasst', es: '{done} tareas hechas · {missed} perdidas' },
  'Inställningar': { en: 'Settings', de: 'Einstellungen', es: 'Ajustes' },
  'Dagen börjar kl.': { en: 'Day starts at', de: 'Der Tag beginnt um', es: 'El día empieza a las' },
  'Dagen slutar kl.': { en: 'Day ends at', de: 'Der Tag endet um', es: 'El día termina a las' },
  'Uppgifterna läggs i den lediga tiden mellan de här klockslagen, runt de fasta aktiviteterna.': { en: 'Tasks are placed in the free time between these times, around the fixed activities.', de: 'Aufgaben werden in die freie Zeit zwischen diesen Uhrzeiten gelegt, um die festen Termine herum.', es: 'Las tareas se colocan en el tiempo libre entre estas horas, alrededor de las actividades fijas.' },
  'Sök, till exempel tvätta eller kök': { en: 'Search, e.g. laundry or kitchen', de: 'Suchen, z. B. Wäsche oder Küche', es: 'Buscar, p. ej. ropa o cocina' },
  ' (pausad)': { en: ' (paused)', de: ' (pausiert)', es: ' (en pausa)' },
  'Kopiera': { en: 'Copy', de: 'Kopieren', es: 'Copiar' },
  'Pausa': { en: 'Pause', de: 'Pausieren', es: 'Pausar' },
  'Återuppta': { en: 'Resume', de: 'Fortsetzen', es: 'Reanudar' },
  '+ Ny aktivitet': { en: '+ New activity', de: '+ Neue Aktivität', es: '+ Nueva actividad' },
  // Prioritet och återkommande
  'Måste göras': { en: 'Must be done', de: 'Muss erledigt werden', es: 'Obligatorio' },
  'Mycket viktigt': { en: 'Very important', de: 'Sehr wichtig', es: 'Muy importante' },
  'Viktigt': { en: 'Important', de: 'Wichtig', es: 'Importante' },
  'Mindre viktigt': { en: 'Less important', de: 'Weniger wichtig', es: 'Menos importante' },
  'Lägst prioritet': { en: 'Lowest priority', de: 'Niedrigste Priorität', es: 'Prioridad más baja' },
  'En gång': { en: 'Once', de: 'Einmal', es: 'Una vez' },
  'Varje dag': { en: 'Every day', de: 'Jeden Tag', es: 'Cada día' },
  'Varje vecka': { en: 'Every week', de: 'Jede Woche', es: 'Cada semana' },
  'Varannan vecka': { en: 'Every other week', de: 'Alle zwei Wochen', es: 'Cada dos semanas' },
  'Varje månad': { en: 'Every month', de: 'Jeden Monat', es: 'Cada mes' },
  'Var {n}:e dag': { en: 'Every {n} days', de: 'Alle {n} Tage', es: 'Cada {n} días' },
  // Formuläret
  'Ändra aktivitet': { en: 'Edit activity', de: 'Aktivität bearbeiten', es: 'Editar actividad' },
  'Ny aktivitet': { en: 'New activity', de: 'Neue Aktivität', es: 'Nueva actividad' },
  '1. Vad ska göras?': { en: '1. What needs doing?', de: '1. Was ist zu tun?', es: '1. ¿Qué hay que hacer?' },
  'Namn': { en: 'Name', de: 'Name', es: 'Nombre' },
  'Städa köket': { en: 'Clean the kitchen', de: 'Küche putzen', es: 'Limpiar la cocina' },
  'Symbol': { en: 'Symbol', de: 'Symbol', es: 'Símbolo' },
  'Appen väljer en symbol utifrån namnet. Tryck på en annan om du vill byta.': { en: 'The app picks a symbol from the name. Tap another one to change it.', de: 'Die App wählt ein Symbol anhand des Namens. Tippe auf ein anderes, um es zu ändern.', es: 'La app elige un símbolo según el nombre. Toca otro para cambiarlo.' },
  'Det här vill jag ta upp': { en: 'Things I want to bring up', de: 'Das möchte ich ansprechen', es: 'Lo que quiero tratar' },
  'Skriv här vad ni ska prata om eller vad som ska tas upp.': { en: 'Write what you want to talk about or work on.', de: 'Schreib hier, worüber ihr sprechen wollt.', es: 'Escribe de qué queréis hablar o qué tratar.' },
  'Tidigare anteckningar': { en: 'Earlier notes', de: 'Frühere Notizen', es: 'Notas anteriores' },
  'Anteckningsfält (till exempel vad man ska ta upp på terapin)': { en: 'Notes field (e.g. what to bring up in therapy)', de: 'Notizfeld (z. B. was man in der Therapie ansprechen will)', es: 'Campo de notas (p. ej. qué tratar en terapia)' },
  'Namnet på andra språk': { en: 'Name in other languages', de: 'Name in anderen Sprachen', es: 'Nombre en otros idiomas' },
  'Lämna tomt för att använda den automatiska översättningen. Skriv något för att rätta den.': { en: 'Leave empty to use the automatic translation. Type something to correct it.', de: 'Leer lassen für die automatische Übersetzung. Etwas eintragen, um sie zu korrigieren.', es: 'Déjalo vacío para usar la traducción automática. Escribe algo para corregirla.' },
  'Kategori': { en: 'Category', de: 'Kategorie', es: 'Categoría' },
  'Ny kategori': { en: 'New category', de: 'Neue Kategorie', es: 'Nueva categoría' },
  'Lägg till': { en: 'Add', de: 'Hinzufügen', es: 'Añadir' },
  'Vem gäller den?': { en: 'Who is it for?', de: 'Für wen?', es: '¿Para quién es?' },
  '2. Hur viktigt är det?': { en: '2. How important is it?', de: '2. Wie wichtig ist es?', es: '2. ¿Qué importancia tiene?' },
  'Prioritet 1 flyttas aldrig automatiskt.': { en: 'Priority 1 is never moved automatically.', de: 'Priorität 1 wird nie automatisch verschoben.', es: 'La prioridad 1 nunca se mueve automáticamente.' },
  '3. Hur lång tid tar det?': { en: '3. How long does it take?', de: '3. Wie lange dauert es?', es: '3. ¿Cuánto tiempo lleva?' },
  'Beräknad tid (minuter)': { en: 'Estimated time (minutes)', de: 'Geschätzte Zeit (Minuten)', es: 'Tiempo estimado (minutos)' },
  'Räkna bara tiden Axel själv arbetar. Väntetid läggs på stegen nedan.': { en: 'Only count the time Axel actually works. Waiting time goes on the steps below.', de: 'Zähle nur die Zeit, in der Axel selbst arbeitet. Wartezeit kommt zu den Schritten unten.', es: 'Cuenta solo el tiempo que Axel trabaja. El tiempo de espera va en los pasos de abajo.' },
  '4. När ska det göras?': { en: '4. When should it be done?', de: '4. Wann soll es erledigt werden?', es: '4. ¿Cuándo hay que hacerlo?' },
  'Datum (tidigast)': { en: 'Date (earliest)', de: 'Datum (frühestens)', es: 'Fecha (como pronto)' },
  'Börjar kl.': { en: 'Starts at', de: 'Beginnt um', es: 'Empieza a las' },
  'Helst kl. (valfritt)': { en: 'Preferably at (optional)', de: 'Am liebsten um (optional)', es: 'Preferiblemente a las (opcional)' },
  'Slutar kl.': { en: 'Ends at', de: 'Endet um', es: 'Termina a las' },
  'Med ett klockslag läggs uppgiften på den tiden i dagen, till exempel städa köket efter middagen. Utan klockslag väljer appen tid.': { en: 'With a time, the task is placed at that time of day, e.g. cleaning the kitchen after dinner. Without one, the app picks a time.', de: 'Mit einer Uhrzeit wird die Aufgabe zu dieser Tageszeit eingeplant, z. B. Küche putzen nach dem Abendessen. Ohne Uhrzeit wählt die App.', es: 'Con una hora, la tarea se coloca a esa hora del día, p. ej. limpiar la cocina después de cenar. Sin hora, la app elige.' },
  'Återkommer': { en: 'Repeats', de: 'Wiederholung', es: 'Se repite' },
  'Inte återkommande': { en: 'Does not repeat', de: 'Keine Wiederholung', es: 'No se repite' },
  'Vissa veckodagar': { en: 'Certain weekdays', de: 'Bestimmte Wochentage', es: 'Ciertos días' },
  'Eget intervall': { en: 'Custom interval', de: 'Eigenes Intervall', es: 'Intervalo propio' },
  'Var': { en: 'Every', de: 'Alle', es: 'Cada' },
  'dag': { en: 'days', de: 'Tage', es: 'días' },
  'Ingen deadline': { en: 'No deadline', de: 'Keine Frist', es: 'Sin fecha límite' },
  'Deadline': { en: 'Deadline', de: 'Frist', es: 'Fecha límite' },
  'Senast datum': { en: 'Latest date', de: 'Spätestens am', es: 'Fecha límite' },
  'Bara datumet är viktigt': { en: 'Only the date matters', de: 'Nur das Datum ist wichtig', es: 'Solo importa la fecha' },
  'Tiden är viktig': { en: 'The time matters', de: 'Die Uhrzeit ist wichtig', es: 'La hora importa' },
  'Senast kl.': { en: 'Latest at', de: 'Spätestens um', es: 'Como tarde a las' },
  '5. Checklista': { en: '5. Checklist', de: '5. Checkliste', es: '5. Lista de pasos' },
  'Vad ska göras i det här steget?': { en: 'What happens in this step?', de: 'Was passiert in diesem Schritt?', es: '¿Qué se hace en este paso?' },
  'Flytta upp': { en: 'Move up', de: 'Nach oben', es: 'Subir' },
  'Flytta ner': { en: 'Move down', de: 'Nach unten', es: 'Bajar' },
  'Ta bort steg': { en: 'Remove step', de: 'Schritt entfernen', es: 'Quitar paso' },
  'Detaljerad instruktion (valfritt)': { en: 'Detailed instruction (optional)', de: 'Genaue Anleitung (optional)', es: 'Instrucción detallada (opcional)' },
  'Väntetid efter steget, med påminnelse (minuter)': { en: 'Waiting time after the step, with reminder (minutes)', de: 'Wartezeit nach dem Schritt, mit Erinnerung (Minuten)', es: 'Espera después del paso, con recordatorio (minutos)' },
  'Text i påminnelsen': { en: 'Reminder text', de: 'Text der Erinnerung', es: 'Texto del recordatorio' },
  'Nu är det dags att hänga tvätten': { en: 'Time to hang up the laundry', de: 'Jetzt die Wäsche aufhängen', es: 'Es hora de tender la ropa' },
  '+ Lägg till steg': { en: '+ Add step', de: '+ Schritt hinzufügen', es: '+ Añadir paso' },
  'Spara aktivitet': { en: 'Save activity', de: 'Aktivität speichern', es: 'Guardar actividad' },
  ' (kopia)': { en: ' (copy)', de: ' (Kopie)', es: ' (copia)' },
  'Skriv ett namn.': { en: 'Enter a name.', de: 'Gib einen Namen ein.', es: 'Escribe un nombre.' },
  'Skriv hur många minuter det tar.': { en: 'Enter how many minutes it takes.', de: 'Gib ein, wie viele Minuten es dauert.', es: 'Escribe cuántos minutos lleva.' },
  'Skriv hur många dagar det ska gå mellan gångerna.': { en: 'Enter how many days between each time.', de: 'Gib ein, wie viele Tage dazwischen liegen.', es: 'Escribe cuántos días entre cada vez.' },
  'Prioritet 1 behöver ett klockslag.': { en: 'Priority 1 needs a time.', de: 'Priorität 1 braucht eine Uhrzeit.', es: 'La prioridad 1 necesita una hora.' },
  'Välj minst en veckodag.': { en: 'Choose at least one weekday.', de: 'Wähle mindestens einen Wochentag.', es: 'Elige al menos un día.' },
}

export function t(sv: string, vars?: Record<string, string | number>): string {
  let s = lang === 'sv' ? sv : D[sv]?.[lang] ?? sv
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
  return s
}
