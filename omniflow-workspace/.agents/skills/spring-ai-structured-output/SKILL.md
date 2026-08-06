---
name: spring-ai-structured-output
description: Use this skill when generating JSON or structured POJOs from an LLM using Spring AI.
---

# Spring AI Structured Output Conventions

## When to use this skill
- When building the Behavioral Categorization Engine.
- When you need the LLM to return data that maps directly to a Java Record or Class.

## How to use it
1. Use the `BeanOutputConverter` provided by Spring AI.
2. Define a Java Record for the expected output: `public record ExpenseCategory(String category, String subcategory, boolean isSubscription) {}`
3. Inject the format into the prompt: 
   `String format = outputConverter.getFormat();`
   `String promptText = "Categorize this transaction: {transaction}. {format}";`
4. Parse the response: `ExpenseCategory result = outputConverter.convert(response.getResult().getOutput().getContent());`
