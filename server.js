const path = require("path");
const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");
const readline = require("readline");
const diskCardtypeRegistry = require("./cardtype-registry");

dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const rootDir = __dirname;
const port = Number(process.env.PORT || 3000);
const defaultBaseUrl = "http://172.20.1.91:3333/v1";
const defaultModel = "qwen2.5-32b";
const defaultMaxTokens = Number(process.env.LLM_MAX_TOKENS || 600);
const supportedFieldTypes = new Set(["const", "enum", "string", "string[]"]);

app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});
app.use(express.static(rootDir, { etag: false, lastModified: false, maxAge: 0 }));

function getConfig() {
  return {
    apiKey: process.env.LLM_API_KEY || "",
    baseUrl: (process.env.LLM_BASE_URL || defaultBaseUrl).replace(/\/$/, ""),
    model: process.env.LLM_MODEL || defaultModel,
    maxTokens: defaultMaxTokens,
  };
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function isPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value);
}

function ensureString(value) {
  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return "";
}

function validateRuntimeRegistry(registry) {
  if (!isPlainObject(registry)) {
    throw new Error("workingRegistry 必须是对象。");
  }

  if (!isPlainObject(registry.shared)) {
    throw new Error("workingRegistry.shared 缺失。");
  }

  if (!Array.isArray(registry.types) || !registry.types.length) {
    throw new Error("workingRegistry.types 不能为空。");
  }

  const seenIds = new Set();

  for (const type of registry.types) {
    if (!isPlainObject(type)) {
      throw new Error("cardtype 定义必须是对象。");
    }

    const typeId = ensureString(type.id).toLowerCase();
    if (!typeId) {
      throw new Error("cardtype 必须包含 id。");
    }

    if (seenIds.has(typeId)) {
      throw new Error(`cardtype id 重复：${typeId}`);
    }
    seenIds.add(typeId);

    if (!isPlainObject(type.schema)) {
      throw new Error(`cardtype ${typeId} 缺少 schema。`);
    }

    if (!Array.isArray(type.schema.required)) {
      throw new Error(`cardtype ${typeId} 的 schema.required 必须是数组。`);
    }

    if (!isPlainObject(type.schema.fields) || !Object.keys(type.schema.fields).length) {
      throw new Error(`cardtype ${typeId} 的 schema.fields 不能为空。`);
    }

    for (const [fieldName, fieldConfig] of Object.entries(type.schema.fields)) {
      if (!isPlainObject(fieldConfig)) {
        throw new Error(`字段 ${typeId}.${fieldName} 配置无效。`);
      }

      if (!supportedFieldTypes.has(fieldConfig.type)) {
        throw new Error(`字段 ${typeId}.${fieldName} 类型不支持：${fieldConfig.type}`);
      }

      if (fieldConfig.type === "enum" && (!Array.isArray(fieldConfig.values) || !fieldConfig.values.length)) {
        throw new Error(`字段 ${typeId}.${fieldName} 的枚举值不能为空。`);
      }
    }
  }
}

function resolveEffectiveRegistry(source) {
  if (!source?.workingRegistry) {
    return {
      registry: diskCardtypeRegistry,
      registrySource: "disk",
    };
  }

  const runtimeRegistry = cloneJson(source.workingRegistry);
  validateRuntimeRegistry(runtimeRegistry);

  return {
    registry: runtimeRegistry,
    registrySource: "working_copy",
  };
}

function getCardTypeConfig(registry, cardType) {
  return registry.types.find((item) => item.id === cardType) || null;
}

function getTemplateConfig(cardTypeConfig, templateType) {
  if (!cardTypeConfig || !Array.isArray(cardTypeConfig.templates) || !templateType) {
    return null;
  }
  return cardTypeConfig.templates.find((item) => item.id === templateType) || null;
}

function getEffectiveSchemaConfig(cardTypeConfig, preferredTemplateType = "") {
  const templateConfig = getTemplateConfig(cardTypeConfig, preferredTemplateType);
  return templateConfig?.schema || cardTypeConfig.schema;
}

function buildSchemaLine(cardTypeConfig, preferredTemplateType = "") {
  const schemaConfig = getEffectiveSchemaConfig(cardTypeConfig, preferredTemplateType);
  const fields = Object.entries(schemaConfig.fields)
    .map(([key, field]) => {
      if (field.type === "const") {
        return `\"${key}\":\"${field.value}\"`;
      }
      if (field.type === "enum") {
        return `\"${key}\":\"${field.values.join("|")}\"`;
      }
      if (field.type === "string[]") {
        return `\"${key}\":string[]`;
      }
      return `\"${key}\":string`;
    })
    .join(",");
  const requiredFields = Array.isArray(schemaConfig.required) ? schemaConfig.required.join(",") : "";
  const templateLabel = preferredTemplateType ? ` (${preferredTemplateType})` : "";

  return `${cardTypeConfig.id}${templateLabel} 卡片 schema：{${fields}}；required：[${requiredFields}]`;
}

function buildSystemPrompt(registry, preferredCardType = "auto", preferredTemplateType = "") {
  const shared = registry.shared;
  const selectedConfig = getCardTypeConfig(registry, preferredCardType);
  const selectedTemplate = getTemplateConfig(selectedConfig, preferredTemplateType);
  const cardTypeInstruction = selectedConfig ? selectedConfig.forceInstruction : shared.autoSelectionRule;
  const templateInstruction = selectedTemplate
    ? `当前 template_type：${selectedTemplate.id}。${selectedTemplate.instruction}`
    : "";
  const autoHints = selectedConfig ? "" : registry.types.map((item) => item.autoHint).filter(Boolean).join("；");
  const schemaLines = selectedConfig
    ? [buildSchemaLine(selectedConfig, preferredTemplateType)]
    : registry.types.map((item) => buildSchemaLine(item));
  const globalConstraints = Array.isArray(shared.globalConstraints) ? shared.globalConstraints.join("；") : "";

  return [
    shared.role,
    shared.mission,
    shared.outputRule,
    shared.allowedTypesRule,
    cardTypeInstruction,
    templateInstruction,
    ...schemaLines,
    autoHints ? `优先规则：${autoHints}` : "",
    globalConstraints ? `字段约束：${globalConstraints}` : "",
    shared.fallbackRule,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildUserPrompt(inputText) {
  return [
    "请将下面内容转换为一个卡片 JSON。",
    "输入内容：",
    inputText,
  ].join("\n");
}

function looksLikeCardObject(value) {
  return isPlainObject(value) && ("card_type" in value || "title" in value || "summary" in value || "metric_value" in value);
}

function extractBalancedJsonCandidate(text, startIndex) {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIndex; i < text.length; i += 1) {
    const char = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }

      if (char === "\\") {
        escaped = true;
        continue;
      }

      if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === "{") {
      depth += 1;
      continue;
    }

    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(startIndex, i + 1).trim();
      }
    }
  }

  return "";
}

function extractJsonText(rawText) {
  const trimmed = String(rawText || "").trim();
  const anchoredPatterns = [
    /\{[\s\S]*?"card_type"\s*:\s*"(?:summary|metric)"[\s\S]*\}$/g,
    /\{[\s\S]*?"title"\s*:\s*"[\s\S]*\}$/g,
  ];

  for (const pattern of anchoredPatterns) {
    const matches = [...trimmed.matchAll(pattern)];
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      const match = matches[i];
      const startIndex = match.index ?? -1;
      if (startIndex < 0) {
        continue;
      }
      const candidate = extractBalancedJsonCandidate(trimmed, startIndex);
      if (!candidate) {
        continue;
      }
      try {
        const parsed = JSON.parse(candidate);
        if (looksLikeCardObject(parsed)) {
          return candidate;
        }
      } catch (error) {
        continue;
      }
    }
  }

  const fencedMatches = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  const validCandidates = [];

  for (let i = fencedMatches.length - 1; i >= 0; i -= 1) {
    const candidate = String(fencedMatches[i][1] || "").trim();
    if (!candidate) {
      continue;
    }
    try {
      const parsed = JSON.parse(candidate);
      validCandidates.push({ candidate, parsed, score: looksLikeCardObject(parsed) ? 2 : 1 });
    } catch (error) {
      continue;
    }
  }

  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] !== "{") {
      continue;
    }
    const candidate = extractBalancedJsonCandidate(trimmed, i);
    if (!candidate) {
      continue;
    }
    try {
      const parsed = JSON.parse(candidate);
      validCandidates.push({ candidate, parsed, score: looksLikeCardObject(parsed) ? 2 : 1 });
    } catch (error) {
      continue;
    }
  }

  if (validCandidates.length) {
    validCandidates.sort((a, b) => b.score - a.score || b.candidate.length - a.candidate.length);
    return validCandidates[0].candidate;
  }

  const lastBrace = trimmed.lastIndexOf("{");
  return lastBrace >= 0 ? trimmed.slice(lastBrace).trim() : trimmed;
}

function parseCardFromRaw(rawText) {
  const extractedText = extractJsonText(rawText);

  try {
    return {
      ok: true,
      extractedText,
      value: JSON.parse(extractedText),
      error: "",
    };
  } catch (error) {
    return {
      ok: false,
      extractedText,
      value: null,
      error: error instanceof Error ? error.message : "JSON 解析失败",
    };
  }
}

function simulateCard(card, simulateMode) {
  if (!card || typeof card !== "object") {
    return card;
  }

  const nextCard = cloneJson(card);

  if (simulateMode === "missing_fields") {
    delete nextCard.title;
    delete nextCard.summary;
    if (nextCard.card_type === "metric") {
      delete nextCard.metric_value;
    }
  }

  if (simulateMode === "too_long") {
    nextCard.title = `${nextCard.title || "超长标题"}这是一段为了演示截断逻辑而故意追加的超长文本`;
    nextCard.summary = `${nextCard.summary || ""} 这是一段为了演示归一化逻辑而追加的超长说明文本，会被系统在展示前自动截断，以避免卡片布局失控。`.repeat(2);
    nextCard.tags = ["高优先级", "需要拍板", "跨部门协同", "演示异常"];
    nextCard.bullets = [
      "这是一条明显超长的 bullet，用来演示列表项截断逻辑，避免内容无限膨胀。",
      "第二条 bullet 同样很长，用来验证多项裁剪是否稳定。",
      "第三条 bullet 继续拉长，用来观察边界处理。",
      "第四条 bullet 理论上会被直接截掉。",
    ];
  }

  if (simulateMode === "invalid_type") {
    nextCard.card_type = "matrix";
    nextCard.risk_level = "critical";
  }

  return nextCard;
}

function clampText(value, maxLength, fieldName, validation, fallbackValue = "") {
  const normalized = ensureString(value) || fallbackValue;

  if (!normalized) {
    if (fallbackValue) {
      validation.defaults_applied.push(fieldName);
    }
    return fallbackValue;
  }

  if (normalized.length > maxLength) {
    validation.truncations.push(fieldName);
    return `${normalized.slice(0, maxLength - 1)}…`;
  }

  return normalized;
}

function normalizeEnum(value, fieldConfig, fieldName, validation) {
  const normalized = ensureString(value).toLowerCase();

  if (fieldConfig.values.includes(normalized)) {
    return normalized;
  }

  if (normalized) {
    validation.warnings.push(`${fieldName} 已重置为 ${fieldConfig.default}`);
  }

  return fieldConfig.default;
}

function normalizeByFieldConfig(value, fieldConfig, fieldName, validation) {
  if (fieldConfig.type === "const") {
    return fieldConfig.value;
  }

  if (fieldConfig.type === "enum") {
    return normalizeEnum(value, fieldConfig, fieldName, validation);
  }

  if (fieldConfig.type === "string[]") {
    const items = Array.isArray(value) ? value : [];
    return items
      .map((item) => ensureString(item))
      .filter(Boolean)
      .slice(0, fieldConfig.maxItems)
      .map((item) => {
        if (item.length > fieldConfig.itemMaxLength) {
          validation.truncations.push(fieldName);
          return `${item.slice(0, fieldConfig.itemMaxLength - 1)}…`;
        }
        return item;
      });
  }

  return clampText(value, fieldConfig.maxLength || 90, fieldName, validation, fieldConfig.default || "");
}

function buildFallbackCard(reason) {
  return {
    card_type: "summary",
    title: "进入降级卡片",
    subtitle: "Fallback Card",
    summary: reason,
    bullets: ["原始输出未通过结构化校验", "前端未直接渲染不稳定结果", "当前返回的是安全降级结果"],
    tags: ["fallback"],
    risk_level: "medium",
  };
}

function normalizeCardByRegistry(card, parseResult, registry, preferredTemplateType = "") {
  const validation = {
    parse_success: parseResult.ok,
    schema_passed: true,
    fallback_triggered: false,
    defaults_applied: [],
    truncations: [],
    warnings: [],
    errors: [],
    card_type_before: isPlainObject(card) ? ensureString(card.card_type) : "",
    card_type_after: "",
    template_type: preferredTemplateType || "",
  };

  if (!parseResult.ok) {
    validation.schema_passed = false;
    validation.fallback_triggered = true;
    validation.errors.push(parseResult.error || "模型输出不是合法 JSON");
    const fallbackCard = buildFallbackCard("模型输出未能解析成 JSON，系统已自动降级。\n请检查 raw output 与 prompt 约束。");
    validation.card_type_after = fallbackCard.card_type;
    return { card: fallbackCard, validation };
  }

  if (!isPlainObject(card)) {
    validation.schema_passed = false;
    validation.fallback_triggered = true;
    validation.errors.push("模型输出不是对象结构");
    const fallbackCard = buildFallbackCard("模型输出不是对象结构，系统已自动降级。");
    validation.card_type_after = fallbackCard.card_type;
    return { card: fallbackCard, validation };
  }

  const cardType = ensureString(card.card_type).toLowerCase();
  const cardTypeConfig = getCardTypeConfig(registry, cardType);
  const schemaConfig = getEffectiveSchemaConfig(cardTypeConfig, preferredTemplateType);

  if (!cardTypeConfig || !schemaConfig) {
    validation.schema_passed = false;
    validation.fallback_triggered = true;
    validation.errors.push("card_type 不在允许范围内");
    const allowedTypes = registry.types.map((item) => item.id).join(" 和 ");
    const fallbackCard = buildFallbackCard(`card_type 不受支持，系统已自动降级。\n当前只支持 ${allowedTypes}。`);
    validation.card_type_after = fallbackCard.card_type;
    return { card: fallbackCard, validation };
  }

  const normalizedCard = {};

  for (const [fieldName, fieldConfig] of Object.entries(schemaConfig.fields)) {
    normalizedCard[fieldName] = normalizeByFieldConfig(card[fieldName], fieldConfig, fieldName, validation);
  }

  if (preferredTemplateType) {
    normalizedCard.template_type = preferredTemplateType;
  }

  for (const requiredField of schemaConfig.required) {
    const value = normalizedCard[requiredField];
    const isMissing = Array.isArray(value) ? value.length === 0 : !ensureString(value);
    if (isMissing) {
      validation.schema_passed = false;
      validation.warnings.push(`${requiredField} 缺失，已补默认值`);
    }
  }

  validation.card_type_after = normalizedCard.card_type;
  return { card: normalizedCard, validation };
}

function normalizeCard(card, parseResult, registry, preferredTemplateType = "") {
  return normalizeCardByRegistry(card, parseResult, registry, preferredTemplateType);
}

async function requestModelStream(config, registry, preferredCardType, preferredTemplateType, inputText) {
  return axios.post(
    `${config.baseUrl}/chat/completions`,
    {
      model: config.model,
      messages: [
        { role: "system", content: buildSystemPrompt(registry, preferredCardType, preferredTemplateType) },
        { role: "user", content: buildUserPrompt(inputText) },
      ],
      max_tokens: config.maxTokens,
      stream: true,
      chat_template_kwargs: {
        enable_thinking: false,
      },
    },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      responseType: "stream",
      timeout: 120000,
    }
  );
}

async function requestModelOnce(config, registry, preferredCardType, preferredTemplateType, inputText) {
  return axios.post(
    `${config.baseUrl}/chat/completions`,
    {
      model: config.model,
      messages: [
        { role: "system", content: buildSystemPrompt(registry, preferredCardType, preferredTemplateType) },
        { role: "user", content: buildUserPrompt(inputText) },
      ],
      max_tokens: config.maxTokens,
      stream: false,
      chat_template_kwargs: {
        enable_thinking: false,
      },
    },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      timeout: 120000,
    }
  );
}

app.get("/api/cardtype-registry", (req, res) => {
  res.json(diskCardtypeRegistry);
});

app.get("/api/health", (req, res) => {
  const config = getConfig();

  res.json({
    configured: Boolean(config.apiKey),
    model: config.model,
    base_url: config.baseUrl,
    max_tokens: config.maxTokens,
  });
});

app.post("/api/generate-card", async (req, res) => {
  const config = getConfig();
  const inputText = ensureString(req.body?.inputText);
  const simulateMode = ensureString(req.body?.simulateMode) || "none";
  const preferredCardType = ensureString(req.body?.preferredCardType) || "auto";
  const preferredTemplateType = ensureString(req.body?.preferredTemplateType) || "";

  if (!inputText) {
    res.status(400).json({ error: "请输入要生成卡片的文本内容。" });
    return;
  }

  if (!config.apiKey) {
    res.status(500).json({
      error: "未配置 LLM_API_KEY，无法调用模型。",
      hint: "请复制 .env.example 为 .env，并填入实际 API Key。",
    });
    return;
  }

  let effectiveRegistry;
  let registrySource;

  try {
    ({ registry: effectiveRegistry, registrySource } = resolveEffectiveRegistry(req.body));
  } catch (error) {
    res.status(400).json({ error: error.message || "workingRegistry 非法。" });
    return;
  }

  try {
    const response = await requestModelOnce(config, effectiveRegistry, preferredCardType, preferredTemplateType, inputText);
    const rawOutput = response.data?.choices?.[0]?.message?.content || response.data?.choices?.[0]?.message?.reasoning || "";
    const parseResult = parseCardFromRaw(rawOutput);
    const parsedCard = parseResult.value;
    const simulatedCard = simulateMode !== "none" ? simulateCard(parsedCard, simulateMode) : parsedCard;
    const { card: normalizedCard, validation } = normalizeCard(simulatedCard, parseResult, effectiveRegistry, preferredTemplateType);

    res.json({
      raw_output: rawOutput,
      extracted_json: parseResult.extractedText,
      parsed_card: parsedCard,
      simulated_card: simulateMode !== "none" ? simulatedCard : null,
      normalized_card: normalizedCard,
      validation,
      model: {
        name: config.model,
      },
      registry_source: registrySource,
      render_mode: validation.fallback_triggered ? "fallback" : "normal",
    });
  } catch (error) {
    const status = error.response?.status || 500;
    const details = error.response?.data || error.message || "模型请求失败";

    res.status(status).json({
      error: "模型请求失败",
      details,
    });
  }
});

app.post("/api/generate-card-stream", async (req, res) => {
  const config = getConfig();
  const inputText = ensureString(req.body?.inputText);
  const simulateMode = ensureString(req.body?.simulateMode) || "none";
  const preferredCardType = ensureString(req.body?.preferredCardType) || "auto";
  const preferredTemplateType = ensureString(req.body?.preferredTemplateType) || "";

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const sendEvent = (event, data) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  if (!inputText) {
    sendEvent("error", { error: "请输入要生成卡片的文本内容。" });
    res.end();
    return;
  }

  if (!config.apiKey) {
    sendEvent("error", {
      error: "未配置 LLM_API_KEY，无法调用模型。",
      hint: "请复制 .env.example 为 .env，并填入实际 API Key。",
    });
    res.end();
    return;
  }

  let effectiveRegistry;
  let registrySource;

  try {
    ({ registry: effectiveRegistry, registrySource } = resolveEffectiveRegistry(req.body));
  } catch (error) {
    sendEvent("error", { error: error.message || "workingRegistry 非法。" });
    res.end();
    return;
  }

  let rawOutput = "";

  try {
    const response = await requestModelStream(config, effectiveRegistry, preferredCardType, preferredTemplateType, inputText);

    sendEvent("meta", {
      model: config.model,
      mode: "stream",
      registry_source: registrySource,
    });

    const lineReader = readline.createInterface({ input: response.data });

    for await (const line of lineReader) {
      const trimmedLine = String(line || "").trim();

      if (!trimmedLine || !trimmedLine.startsWith("data:")) {
        continue;
      }

      const chunkText = trimmedLine.slice(5).trim();

      if (!chunkText || chunkText === "[DONE]") {
        continue;
      }

      let payload;
      try {
        payload = JSON.parse(chunkText);
      } catch (error) {
        continue;
      }

      const deltaContent = payload?.choices?.[0]?.delta?.content || "";
      const deltaReasoning = payload?.choices?.[0]?.delta?.reasoning || "";
      const delta = deltaContent || deltaReasoning;
      const finishReason = payload?.choices?.[0]?.finish_reason || null;

      if (delta) {
        rawOutput += delta;
        sendEvent("raw", { raw_output: rawOutput, delta });

        const parseResult = parseCardFromRaw(rawOutput);
        if (parseResult.ok) {
          const parsedCard = parseResult.value;
          const simulatedCard = simulateMode !== "none" ? simulateCard(parsedCard, simulateMode) : parsedCard;
          const { card: normalizedCard, validation } = normalizeCard(simulatedCard, parseResult, effectiveRegistry, preferredTemplateType);

          sendEvent("preview", {
            extracted_json: parseResult.extractedText,
            parsed_card: parsedCard,
            simulated_card: simulateMode !== "none" ? simulatedCard : null,
            normalized_card: normalizedCard,
            validation,
            registry_source: registrySource,
            render_mode: validation.fallback_triggered ? "fallback" : "normal",
          });
        }
      }

      if (finishReason) {
        break;
      }
    }

    const finalParseResult = parseCardFromRaw(rawOutput);
    const finalParsedCard = finalParseResult.value;
    const finalSimulatedCard = simulateMode !== "none" ? simulateCard(finalParsedCard, simulateMode) : finalParsedCard;
    const { card: finalNormalizedCard, validation: finalValidation } = normalizeCard(finalSimulatedCard, finalParseResult, effectiveRegistry, preferredTemplateType);

    sendEvent("done", {
      raw_output: rawOutput,
      extracted_json: finalParseResult.extractedText,
      parsed_card: finalParsedCard,
      simulated_card: simulateMode !== "none" ? finalSimulatedCard : null,
      normalized_card: finalNormalizedCard,
      validation: finalValidation,
      model: { name: config.model },
      registry_source: registrySource,
      render_mode: finalValidation.fallback_triggered ? "fallback" : "normal",
    });
    res.end();
  } catch (error) {
    const details = error.response?.data || error.message || "模型请求失败";
    sendEvent("error", { error: "模型请求失败", details });
    res.end();
  }
});

app.get("/llm-card-demo", (req, res) => {
  res.sendFile(path.join(rootDir, "index.html"));
});

app.get("/", (req, res) => {
  res.sendFile(path.join(rootDir, "index.html"));
});

app.listen(port, () => {
  console.log(`LLM demo server running at http://localhost:${port}`);
});
