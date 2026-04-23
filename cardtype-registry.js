module.exports = {
  shared: {
    role: "你是卡片数据生成器。",
    mission: "你必须把用户输入转换成一个可渲染的 JSON 对象。",
    outputRule: "只允许输出合法 JSON，不要输出 markdown 代码块，不要输出解释。",
    allowedTypesRule: "卡片类型只允许 summary 或 metric。",
    autoSelectionRule: "card_type 由你根据内容在 summary 和 metric 中自行判断。",
    globalConstraints: [
      "title 不超过 20 字",
      "subtitle 不超过 30 字",
      "summary 不超过 90 字",
      "bullets 最多 3 条，每条不超过 30 字",
      "tags 最多 3 个，每个不超过 10 字"
    ],
    fallbackRule: "如果信息不足，不要编造，使用空字符串或空数组。"
  },
  types: [
    {
      id: "summary",
      label: "摘要卡",
      description: "适合结论、建议、评审摘要，也支持安全生产模板方案。",
      renderer: "summary-card",
      renderDescription: "标题 + 摘要 + 要点列表 + 标签 / 按模板展示扩展区块",
      forceInstruction: "本次必须输出 summary 卡片，不要自行切换其他 card_type。",
      autoHint: "如果输入主要是结论、建议、评审意见，用 summary。",
      templates: [
        {
          id: "default",
          label: "默认摘要",
          instruction: "按通用摘要卡输出，重点输出 title、summary、bullets、tags。",
          schema: {
            required: ["title"],
            fields: {
              card_type: {
                type: "const",
                value: "summary",
                description: "卡片类型：摘要卡"
              },
              title: {
                type: "string",
                maxLength: 20,
                default: "未命名摘要卡",
                description: "主标题"
              },
              subtitle: {
                type: "string",
                maxLength: 30,
                default: "",
                description: "辅助说明"
              },
              summary: {
                type: "string",
                maxLength: 90,
                default: "",
                description: "核心摘要"
              },
              bullets: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "关键要点列表"
              },
              tags: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 10,
                default: [],
                description: "标签"
              },
              risk_level: {
                type: "enum",
                values: ["low", "medium", "high"],
                default: "low",
                description: "风险等级"
              }
            }
          }
        },
        {
          id: "identify",
          label: "隐患识别",
          instruction: "重点输出 hazards、actions、references，不要混入跟踪状态字段。",
          schema: {
            required: ["title", "summary", "hazards", "actions"],
            fields: {
              card_type: {
                type: "const",
                value: "summary",
                description: "卡片类型：摘要卡"
              },
              title: {
                type: "string",
                maxLength: 20,
                default: "未命名隐患识别卡",
                description: "主标题"
              },
              subtitle: {
                type: "string",
                maxLength: 30,
                default: "隐患识别",
                description: "辅助说明"
              },
              summary: {
                type: "string",
                maxLength: 90,
                default: "",
                description: "总括说明"
              },
              hazards: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "隐患描述列表"
              },
              actions: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "整改建议列表"
              },
              references: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 40,
                default: [],
                description: "相关依据列表"
              },
              risk_level: {
                type: "enum",
                values: ["low", "medium", "high"],
                default: "medium",
                description: "风险等级"
              }
            }
          }
        },
        {
          id: "rectify",
          label: "整改跟踪",
          instruction: "重点输出 actions、responsible_party、deadline、status，并保留必要的 hazards 概述。",
          schema: {
            required: ["title", "summary", "actions", "status"],
            fields: {
              card_type: {
                type: "const",
                value: "summary",
                description: "卡片类型：摘要卡"
              },
              title: {
                type: "string",
                maxLength: 20,
                default: "未命名整改跟踪卡",
                description: "主标题"
              },
              subtitle: {
                type: "string",
                maxLength: 30,
                default: "整改跟踪",
                description: "辅助说明"
              },
              summary: {
                type: "string",
                maxLength: 90,
                default: "",
                description: "总括说明"
              },
              hazards: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "隐患概述列表"
              },
              actions: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "整改措施列表"
              },
              responsible_party: {
                type: "string",
                maxLength: 24,
                default: "",
                description: "责任方"
              },
              deadline: {
                type: "string",
                maxLength: 24,
                default: "",
                description: "整改期限"
              },
              status: {
                type: "enum",
                values: ["todo", "doing", "done"],
                default: "todo",
                description: "整改状态"
              },
              risk_level: {
                type: "enum",
                values: ["low", "medium", "high"],
                default: "medium",
                description: "风险等级"
              }
            }
          }
        },
        {
          id: "violation",
          label: "违章分析",
          instruction: "重点输出 hazards、causes、actions，用于说明违章现象、原因和整改要求。",
          schema: {
            required: ["title", "summary", "hazards", "causes", "actions"],
            fields: {
              card_type: {
                type: "const",
                value: "summary",
                description: "卡片类型：摘要卡"
              },
              title: {
                type: "string",
                maxLength: 20,
                default: "未命名违章分析卡",
                description: "主标题"
              },
              subtitle: {
                type: "string",
                maxLength: 30,
                default: "违章分析",
                description: "辅助说明"
              },
              summary: {
                type: "string",
                maxLength: 90,
                default: "",
                description: "总括说明"
              },
              hazards: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "违章现象列表"
              },
              causes: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "原因分析列表"
              },
              actions: {
                type: "string[]",
                maxItems: 3,
                itemMaxLength: 30,
                default: [],
                description: "整改要求列表"
              },
              risk_level: {
                type: "enum",
                values: ["low", "medium", "high"],
                default: "medium",
                description: "风险等级"
              }
            }
          }
        }
      ],
      schema: {
        required: ["title"],
        fields: {
          card_type: {
            type: "const",
            value: "summary",
            description: "卡片类型：摘要卡"
          },
          title: {
            type: "string",
            maxLength: 20,
            default: "未命名摘要卡",
            description: "主标题"
          },
          subtitle: {
            type: "string",
            maxLength: 30,
            default: "",
            description: "辅助说明"
          },
          summary: {
            type: "string",
            maxLength: 90,
            default: "",
            description: "核心摘要"
          },
          bullets: {
            type: "string[]",
            maxItems: 3,
            itemMaxLength: 30,
            default: [],
            description: "关键要点列表"
          },
          tags: {
            type: "string[]",
            maxItems: 3,
            itemMaxLength: 10,
            default: [],
            description: "标签"
          },
          risk_level: {
            type: "enum",
            values: ["low", "medium", "high"],
            default: "low",
            description: "风险等级"
          }
        }
      }
    },
    {
      id: "metric",
      label: "指标卡",
      description: "适合指标、涨跌、经营数据。",
      renderer: "metric-card",
      renderDescription: "大数字 + 趋势 + 指标解释",
      forceInstruction: "本次必须输出 metric 卡片，不要自行切换其他 card_type。",
      autoHint: "如果输入主要是数字、指标、涨跌变化，用 metric。",
      schema: {
        required: ["title", "metric_value"],
        fields: {
          card_type: {
            type: "const",
            value: "metric",
            description: "卡片类型：指标卡"
          },
          title: {
            type: "string",
            maxLength: 20,
            default: "未命名指标卡",
            description: "主标题"
          },
          subtitle: {
            type: "string",
            maxLength: 30,
            default: "",
            description: "辅助说明"
          },
          metric_value: {
            type: "string",
            maxLength: 24,
            default: "--",
            description: "核心数值"
          },
          metric_label: {
            type: "string",
            maxLength: 18,
            default: "核心指标",
            description: "指标名称"
          },
          trend: {
            type: "enum",
            values: ["up", "down", "flat"],
            default: "flat",
            description: "趋势方向"
          },
          trend_text: {
            type: "string",
            maxLength: 24,
            default: "趋势待确认",
            description: "趋势解释"
          },
          summary: {
            type: "string",
            maxLength: 90,
            default: "",
            description: "指标解读"
          },
          tags: {
            type: "string[]",
            maxItems: 3,
            itemMaxLength: 10,
            default: [],
            description: "标签"
          },
          risk_level: {
            type: "enum",
            values: ["low", "medium", "high"],
            default: "low",
            description: "风险等级"
          }
        }
      }
    }
  ]
};

