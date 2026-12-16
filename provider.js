export const providerModels = async () => {
  return {
    models: [
      {
        id: "deepseek-v4.1-flash-1017",
        name: "DeepSeek V4.1 Flash",
        context_limit: 256000,
        output_limit: 4096,
        cost_per_1k_input: 0.00001,
        cost_per_1k_output: 0.00003,
        description: "DeepSeek V4.1 Flash，免费档上下文 256K",
        free: true,
      },
    ],
  }
}
