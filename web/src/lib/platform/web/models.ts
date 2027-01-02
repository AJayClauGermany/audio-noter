import type { Model, ModelInfo } from "../transcriber.ts";

/** A file on Hugging Face, in the version that was tried. */
interface ModelFile {
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface Source extends Pick<ModelInfo, "name" | "description"> {
  readonly model: Model;
  readonly repository: string;
  readonly revision: string;
  readonly files: readonly ModelFile[];
}

/** The same for every size of Whisper. */
const SHARED: readonly ModelFile[] = [
  {
    name: "preprocessor_config.json",
    bytes: 339,
    sha256: "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d",
  },
  {
    name: "tokenizer.json",
    bytes: 2_480_466,
    sha256: "27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566",
  },
];

/** What browsers on phones can hold. These also say when each word was spoken. */
export const SOURCES: readonly Source[] = [
  {
    model: "WhisperBase",
    name: "Whisper Base",
    description: "Hears the language of this device. Less accurate than the desktop app.",
    repository: "onnx-community/whisper-base_timestamped",
    revision: "608c49e61301901684bc36cac8f74b95ff6b5a8e",
    files: [
      ...SHARED,
      {
        name: "config.json",
        bytes: 2243,
        sha256: "f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b",
      },
      {
        name: "generation_config.json",
        bytes: 3832,
        sha256: "61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0",
      },
      {
        name: "tokenizer_config.json",
        bytes: 282_682,
        sha256: "2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573",
      },
      {
        name: "onnx/encoder_model_quantized.onnx",
        bytes: 23_159_167,
        sha256: "2714484ebe1bae7c1646e8eadb768bb9d415cf11763466d21f23039a29c62e6f",
      },
      {
        name: "onnx/decoder_model_merged_quantized.onnx",
        bytes: 53_712_708,
        sha256: "cf9a8d5bcddc0917a0078135b484cedcaf44f28909cd91910abd29dced9171db",
      },
    ],
  },
  {
    model: "WhisperTiny",
    name: "Whisper Tiny",
    description: "Twice as fast, for phones with little memory. Makes many mistakes.",
    repository: "onnx-community/whisper-tiny_timestamped",
    revision: "517244293732ee2d58139af5814231b7e6830a0d",
    files: [
      ...SHARED,
      {
        name: "config.json",
        bytes: 2243,
        sha256: "46aeea0a406afbeb563fc8e59ca10609203df4299af6a83f73752fef369efd2d",
      },
      {
        name: "generation_config.json",
        bytes: 3772,
        sha256: "f5c67e5a4f7102f8cb4d058bc95da276bbc19eeec997267c3bb0f25ef68facd1",
      },
      {
        name: "tokenizer_config.json",
        bytes: 282_683,
        sha256: "2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce",
      },
      {
        name: "onnx/encoder_model_quantized.onnx",
        bytes: 10_097_109,
        sha256: "d4397fbfed1975bb5dd1bedb748808367331c85293f54cbc927774728daec2b2",
      },
      {
        name: "onnx/decoder_model_merged_quantized.onnx",
        bytes: 30_730_264,
        sha256: "ced2053c1aa8ff7048927197416a5c169f50010e7b280e5d564b46a991fca011",
      },
    ],
  },
];

/** The cache of the browser with all models. The library finds files there by their address. */
export const SHELF = "speech-models";

export const addressOf = ({ repository, revision }: Source, file: ModelFile) =>
  `https://huggingface.co/${repository}/resolve/${revision}/${file.name}`;

export const sizeOf = ({ files }: Source) => files.reduce((sum, { bytes }) => sum + bytes, 0);
