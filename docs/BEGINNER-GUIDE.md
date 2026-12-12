# The LocalMind beginner guide

This guide is for a smart person who has used ChatGPT but has never run a model locally. It explains the whole stack in plain language, with the exact tradeoffs LocalMind makes.

By the end, you should be able to answer:

- Why does a model file fit on a phone?
- What is the difference between a model and an inference engine?
- Why does context length consume memory?
- Why is Q4 smaller than Q8, and what do you lose?
- What actually leaves the device?
- How do you choose a model that will not freeze your machine?

If you finish this page, you will know more than most interview candidates.

---

## 1. The shape of the system

LocalMind has four moving parts:

```text
your text
   │
   ▼
tokenizer ──► token IDs ──► model weights + inference engine
                                  │
                                  ▼
                            next-token probabilities
                                  │
                                  ▼
                         sampled token ──► text
```

The **model** is a file of learned weights. The **engine** is software that reads the weights and does the math. The **tokenizer** converts text to numbers. The **app** is the interface around all three.

LocalMind does not contain a hidden server. It contains a model file, a runtime and a local database.

---

## 2. A model is a file, not a website

A language model is a very large mathematical function. Its behavior is stored in numbers called **weights**. Those numbers are serialized into a file.

The file format used here is **GGUF**. GGUF stores:

- the weight tensors,
- model architecture metadata,
- tokenizer vocabulary,
- quantization details,
- optional chat-template information.

The inference engine reads that file. On the web, llama.cpp is compiled to WebAssembly and runs inside the browser. On Android and iOS, llama.cpp is compiled into the app and runs as native code.

A useful analogy: a GGUF file is a music recording; llama.cpp is the player. You need both, and neither one is a streaming service.

---

## 3. Tokens are pieces of words

Models do not read characters one at a time, and they do not read whole sentences. They read **tokens**.

For English, a token is often a short word or word fragment. The exact split depends on the tokenizer. The model sees a sequence of integer IDs, not the letters you typed.

This matters for three reasons:

1. **Context limits are measured in tokens, not words.**
2. **Speed is measured in tokens/second, not words/second.**
3. **Prompts cost memory and compute in tokens.**

A rough English estimate is 1 token ≈ 0.75 words, but code, URLs and non-English text can use many more tokens per visible character.

---

## 4. The model predicts one token at a time

Generation is a loop:

1. Read the prompt tokens.
2. Predict a probability for every possible next token.
3. Pick one token using a sampling strategy.
4. Append it to the sequence.
5. Repeat until a stop condition or the token limit.

That is why a response appears word by word. It is also why the first token is often slower: the engine has to process the prompt and load the model before it can produce anything.

---

## 5. Context is working memory

The **context window** is the maximum number of tokens the model can attend to at once. It includes:

- the system prompt,
- all previous messages,
- the current user message,
- the tokens generated so far.

A larger context lets the model refer to more history, but it costs memory. Attention needs a **KV cache**: saved key/value state for every token in the window.

LocalMind exposes context length per chat. Increasing it can improve long conversations and document-style work, but it also increases the estimated memory footprint and can slow prompt processing.

A larger context is not automatically better. It can make a small model slower and more distracted. Start at 4096 tokens unless you have a specific reason to go higher.

---

## 6. Quantization: smaller weights, some quality loss

A model trained in 16-bit precision can be stored in fewer bits. This is **quantization**.

| Format | Rough bits per weight | Effect |
| --- | ---: | --- |
| `Q8_0` | 8 | Larger, slower, closer to the original |
| `Q4_0` | 4 | Smaller, faster, some quality loss |

Quantization is not a free lunch. A Q4 model can fit where the original cannot, but it may make more mistakes, lose nuance or degrade on unusual tasks.

For a 360M model, the difference is manageable and the size win is large. For a 2B model, Q4_0 is often the only practical phone option. Q8_0 is for machines with more memory.

The sizes in LocalMind's catalog are real file sizes. The app verifies the downloaded byte count before marking a model installed.

---

## 7. RAM is the real constraint

A phone does not need a discrete GPU to run a small model, but it does need free RAM.

Two things dominate memory use:

1. **Weights** — roughly the model file size once loaded.
2. **KV cache and runtime overhead** — grows with context length and model architecture.

LocalMind uses this planning estimate:

```text
estimated peak = model size × 1.08 + context length × 0.000075 GB + 0.25 GB
device budget   = RAM × 0.75
```

The `1.08` is a safety margin for runtime overhead. The `0.25 GB` covers the engine and temporary buffers. The `0.75` budget factor leaves room for the operating system, the browser and other apps.

If peak is below budget, the UI says **Fits**. That is guidance, not a guarantee. A phone with many background apps can still run out of memory.

Practical rules:

- 4 GB phone: start with SmolLM2 360M or Qwen3.5 0.8B Q4_0.
- 6–8 GB phone: Qwen3.5 0.8B Q4_0 is comfortable; 2B Q4_0 may fit but will be slower.
- 12 GB phone or laptop: 2B Q4_0/Q8_0 becomes practical.
- Browser: memory limits are shared with every open tab. Start small.

---

## 8. Speed is tokens per second

CPU inference is honest but not instant. Two numbers matter:

- **Prompt processing** — how fast the engine reads the input.
- **Generation** — how fast it produces new tokens.

On the Android 16 test emulator, SmolLM2 360M generated roughly 25–45 tokens/second after load. Real phones vary with cores, thermals, memory pressure and model size. A 2B model is much slower.

First response after a model load is slower because the weights have to be read into memory. Later responses reuse the loaded model until you switch models or reload.

If speed matters:

1. Pick a smaller model.
2. Use Q4_0 instead of Q8_0.
3. Keep context at 4096 unless you need more.
4. Close other memory-heavy apps.
5. Accept that this is CPU inference, not a data-center GPU.

---

## 9. Sampling: why the same prompt can give different answers

The model outputs probabilities for the next token. The app must choose one. That choice is **sampling**.

- **Temperature** scales randomness. `0` is nearly deterministic; high values are more creative and less reliable.
- **Top-p** keeps the smallest set of tokens whose combined probability reaches `p`.
- **Top-k** only considers the `k` most likely tokens.
- **Repeat penalty** discourages repeating tokens that already appeared.

LocalMind defaults to:

```text
temperature 0.70 · top-p 0.95 · top-k 40 · repeat penalty 1.10
```

These are reasonable general-purpose values. Lower temperature for extraction and code; higher for brainstorming. Do not treat them as quality knobs. They are behavior knobs.

---

## 10. The privacy boundary is the network

A local-first product still needs one network operation: the model download.

After that:

- prompts are processed on the device,
- replies are generated on the device,
- chat history is stored locally,
- settings are stored locally,
- no telemetry is sent.

On Android, models live in the app's private data directory. On iOS, they live in `Library/Caches` because Apple may reclaim cache space; LocalMind detects a missing file and asks for a re-download. On the web, the browser caches the model.

The model download itself goes to the publisher you choose. A custom model URL must be HTTPS and end in `.gguf`. LocalMind checks the downloaded size; it does not execute the file.

This is why the privacy claim is stronger than a policy: there is no inference endpoint to send data to.

---

## 11. Choosing your first model

Start with the smallest model that can do your job.

| Situation | Start with | Why |
| --- | --- | --- |
| Browser demo, old phone, quick drafts | SmolLM2 360M Q4_0 | 219 MB, fast, low memory |
| Modern phone, everyday questions | Qwen3.5 0.8B Q4_0 | Better quality, still phone-friendly |
| Laptop or 12 GB phone | Qwen3.5 2B Q4_0 | More reasoning, more memory |
| Quality over speed on a strong device | Qwen3.5 0.8B or 2B Q8_0 | Less quantization loss |

Do not start with the largest model. Confirm the full loop first: download, load, answer, export, reload. Then move up.

---

## 12. A five-minute exercise

1. Open the web app and download SmolLM2 360M.
2. Ask: “Explain what a token is in two sentences.”
3. Look at the token count and tokens/second under the reply.
4. Open the context panel and change temperature to `0.2`. Ask the same question again.
5. Change it to `1.2` and ask again. Compare the answers.
6. Open **Models**, check the fit badge and the license link.
7. Turn off your network and ask another question.
8. Export the chat. Inspect the JSON. Confirm where the data came from.

If all eight steps work, you understand the product loop.

---

## 13. Interview-ready answers

**“Is this actually private?”**
The model, prompt processing, generation and history are local. The only network call the app initiates is the model download. There is no account, no telemetry and no inference API. You can verify the code path.

**“Why not use a GPU?”**
CPU inference is slower but portable and consistent. It avoids device-specific acceleration paths and keeps the privacy boundary simple. The tradeoff is honest: small models only, and 2B is slow on phones.

**“What is GGUF?”**
A file format for quantized model weights plus metadata and tokenizer information, designed for llama.cpp-compatible inference.

**“Why does context length matter?”**
Every token in the window needs attention state in the KV cache. A larger context uses more RAM and can slow processing. It is working memory, not free storage.

**“What is quantization?”**
Storing weights at lower precision to reduce file size and memory use, at the cost of some quality. Q4_0 is smaller and faster; Q8_0 is closer to the original.

**“Why is the first response slower?”**
The engine must load the weights and process the prompt before it can generate the first token. Later responses reuse the loaded model.

**“Can it work offline?”**
Yes, after the model is downloaded. The web build caches the model; native builds store it in the app sandbox.

**“What is the biggest limitation?”**
The model is small. It is useful for private drafting, summaries and offline assistance, not for matching a frontier hosted model.

---

## 14. Glossary

| Term | Meaning |
| --- | --- |
| **GGUF** | File format for quantized model weights and metadata used by llama.cpp. |
| **Inference** | Running a trained model to produce output. |
| **Token** | A piece of text the model reads or writes. |
| **Context window** | Maximum tokens the model can attend to at once. |
| **KV cache** | Saved attention state for tokens in the context. |
| **Quantization** | Reducing weight precision to save memory and disk. |
| **Q4_0 / Q8_0** | Common quantization formats at roughly 4 and 8 bits per weight. |
| **Temperature** | Sampling randomness control. |
| **Top-p / Top-k** | Strategies for limiting which next tokens are considered. |
| **Tokens/second** | Generation speed. |
| **WebAssembly** | A portable binary format that lets llama.cpp run in the browser. |
| **Capacitor** | Framework that packages a web app as a native Android/iOS shell. |
| **APK / AAB** | Android install package / Play Store upload bundle. |
| **TestFlight** | Apple's beta distribution service for signed iOS builds. |

---

## 15. Where to go next

- [Architecture](ARCHITECTURE.md) — how the code is organized.
- [Distribution](DISTRIBUTION.md) — how the APK, web build, container and iOS build are shipped.
- [Self-hosting](SELF-HOSTING.md) — static hosting, Docker and the COOP/COEP headers.
- [Security](../SECURITY.md) — threat model and reporting.
- [Privacy](PRIVACY.md) — the data map.

The shortest path to understanding is still the product: open it, ask a question, then check where the data went.
