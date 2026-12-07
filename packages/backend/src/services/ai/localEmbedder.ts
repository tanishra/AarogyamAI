import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import { SemanticEmbedder } from './semanticFilter';

/**
 * Local embedder — ONNX sentence embeddings via transformers.js
 * (default Xenova/all-MiniLM-L6-v2, ~23MB, quantized). No API key, no
 * network after first download; weights cache in
 * ~/.cache/huggingface (or HF_HOME).
 *
 * The feature-extraction pipeline is a lazy singleton — model load
 * happens once, on first embed call.
 */
export function createLocalEmbedder(model: string): SemanticEmbedder {
  let extractor: Promise<FeatureExtractionPipeline> | null = null;
  const getExtractor = () => (extractor ??= pipeline('feature-extraction', model));

  return {
    embed: async (texts: string[]) => {
      const ext = await getExtractor();
      const out = await ext(texts, { pooling: 'mean', normalize: true });
      return out.tolist() as number[][];
    },
  };
}
