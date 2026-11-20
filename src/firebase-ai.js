export function getAIWithAppCheck({ appCheckConfigured, initializeAppCheck, createAI }) {
  if (appCheckConfigured) initializeAppCheck()
  return createAI()
}
