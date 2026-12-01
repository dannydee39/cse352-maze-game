import { evaluateExperiment } from './evaluation';
import type { ExperimentInput } from './evaluation';

self.onmessage = (event: MessageEvent<ExperimentInput>) => {
  try { self.postMessage({ result: evaluateExperiment(event.data) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'Evaluation failed.' }); }
};
