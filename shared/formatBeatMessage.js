//Used in  AIUI chat.jsx directly and chatConnector.js wraps it as 
// activeCompanion.formatBeatMessage.  which, App.jsx calls to format beat messages for display

export function formatBeatMessage(productionTitle, beat) {
  if (typeof beat.content !== 'string' || !beat.content.trim()) {
    throw new Error('This beat has no script content in the database, so it was not sent. The production data needs to be refreshed.')
  }

  const stageNotes = [
    beat.setLayout && `Set: ${beat.setLayout}`,
    beat.lighting && `Lighting: ${beat.lighting}`,
    beat.blocking && `Blocking: ${beat.blocking}`,
  ].filter(Boolean)

  return [
    `Let's watch this beat from ${productionTitle} together.`,
    `Scene ${beat.sceneNumber} · Beat ${beat.beatNumber}`,
    '',
    ...(stageNotes.length ? ['', 'Stage notes:', ...stageNotes] : []),
    '',
    beat.content,
    '',
    'This is the beat I just sent. Enjoy it! And we can discuss it for as many turns as we like.',
  ].join('\n')
}
