// Textos del recordatorio diario local (español de México, voz de docs/DISENO.md §6).
//
// El recordatorio se programa en el celular con días de anticipación: no sabe si tu pareja ya
// contestó. Por eso los textos normales nunca dicen nada de lo que hizo; solo el de hoy, y solo si
// al programarlo ya se sabía que contestó (`partnerAnswered`), lo dice (D158).

export type ReminderCopy = { title: string; body: string };

export function reminderCopy(i: {
  partner: string | null;
  seed: number;
  /** Solo para el recordatorio de hoy: la pareja ya contestó cuando se programó. */
  partnerAnswered?: boolean;
}): ReminderCopy {
  const name = i.partner?.replace(/\s+/g, ' ').trim() || null;
  const variants: ReminderCopy[] = i.partnerAnswered
    ? [
        {
          title: 'Falta tu respuesta',
          body: name
            ? `${name} ya contestó la de hoy. Contesta tú para leerle.`
            : 'Tu pareja ya contestó la de hoy. Contesta tú para leerle.',
        },
        {
          title: 'Te están esperando',
          body: name
            ? `${name} ya dejó su respuesta. Se abre cuando contestes.`
            : 'Ya está su respuesta. Se abre cuando contestes.',
        },
      ]
    : [
        {
          title: 'La pregunta de hoy',
          body: 'Aún no contestas. Sale rápido.',
        },
        {
          title: 'Falta tu respuesta',
          body: 'Cuando puedas. No tiene que ser larga.',
        },
        {
          title: 'Un ratito para ustedes',
          body: name
            ? `La pregunta de hoy sigue sin tu respuesta. ¿Qué crees que ponga ${name}?`
            : 'La pregunta de hoy sigue sin tu respuesta.',
        },
        {
          title: 'Hoy toca contestar',
          body: name
            ? `Cuando contesten los dos, ya se pueden leer ${name} y tú.`
            : 'Cuando contesten los dos, se abre la conversación.',
        },
      ];
  const n = Number.isFinite(i.seed) ? Math.floor(Math.abs(i.seed)) : 0;
  return variants[n % variants.length];
}
