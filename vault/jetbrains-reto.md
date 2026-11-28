![JetBrains](img/reto/jetbrains-logo.png)

# No code / Low code — JetBrains

> Transcripción de `HackEPS_ No code - Low code-1.pdf` (enunciado oficial del reto, HackEPS 2026).

JetBrains cares about how programming is taught, and about the people who teach it. For this challenge, we're asking you to create an application, IntelliJ-based plugin, or ACP agent (connected via JetBrains Air) that helps teach computer science and programming concepts without students having to write code from scratch, designed for a real classroom, **with the teacher in the loop**.

Build with [JetBrains Air](https://www.jetbrains.com/air/ides/) (recommended):

We recommend building your project using JetBrains Air in your JetBrains IDE. It isn't mandatory, but it is part of how your project will be judged (see Agentic Development Process below). Air lets you run AI coding agents side by side, track and review their work in one place, and steer them with the IDE's own intelligence behind them:

- Bring the agent you already use: Codex, Gemini, GitHub Copilot, Claude and Junie work out of the box, and others connect via ACP.
- No agent or subscription? Try Junie Lite for free.
- Agents work with the IDE's deterministic tools, so they take fewer wrong turns and use fewer tokens.
- Getting started: install the [Air plugin](https://plugins.jetbrains.com/plugin/33314-air) in your JetBrains IDE and read the [Air documentation](https://www.jetbrains.com/help/air-ides/air.html).

## Case Description

**Context:** teach computer science and programming concepts without the need for coding. Students can read or fix code in any form (actual code, blocks, schemes, etc.), but they will not write code from scratch. This challenge puts the focus on the **teaching that doesn't happen only between a student and an AI, it happens in a classroom, with a teacher in the loop.** Most 2020's era EdTech AI tools were designed as a 1:1 chatbot with the student, as if the teacher didn't exist. That solves, at best, half the problem.

The question this challenge wants you to ask yourselves isn't "how do I get the AI to explain a concept well?" that's already been done. It's: **how do I build a tool that makes the teacher a better teacher, not just the student a better student?** A real teacher doesn't just answer questions: they notice that half the class is stuck on the same point, decide to reframe an explanation on the fly, know who needs to be pushed harder and who needs support. That gap is still wide open, and it's much harder, and much more interesting, than yet another code tutor in a chat window.

The strongest submissions will treat **"does this actually teach, or does it just complete the task (for the student, or for the teacher)?"** as a first-class design question, not an afterthought.

## Objectives

- Develop a no-code/low-code solution that effectively teaches computer science and programming concepts, but designed from the start for the **teacher + students** pair, not just for the student alone.
- Use LLMs, or any combination of ML models, with techniques like RAG (or an agent framework such as Koog), but consider whether a single-shot RAG lookup is enough for your idea, or whether it needs to reason over multiple turns: diagnosing why a specific student is stuck, or detecting a pattern of errors repeating across several students at once, not just answering what someone typed. You can use any programming language and technology you see fit. We'll provide each team with an OpenAI API access key.
- Design for teaching, not just answering. Whatever form your solution takes, be able to explain how it avoids simply doing the task for the student or for the teacher. E.g., guiding toward the fix rather than supplying it outright, or giving the teacher a read on their class that helps them decide, not a decision already made.
- **Think of the classroom as the unit, not just the individual.** What does the teacher see that they wouldn't see without the tool? How does it change what they can do in class tomorrow, not just what they know today?
- **Final project:** an ACP agent (connected via JetBrains Air), a web app, a desktop app, a mobile app, an IDE plugin…

## How to Start

**Basic stack (starter):**

- A simple Python server example is provided, using FastAPI (Flask also works, an IDE course is available to help) and the LlamaIndex API for RAG.
- If you're building an IDE plugin: the JetBrains Academy IDE Plugin Development Course covers PSI and plugin basics; the IntelliJ Platform Plugin Template and SDK docs help you start quickly; there are reference examples for using OpenAI models inside an IntelliJ IDEA plugin; and the **KInference** library lets you run ML models directly inside the plugin.
- **If you're building an ACP agent:** an agent that teachers or students can reach directly from their JetBrains IDE through Air. The Koog ACP guide includes a ready-made acp-agent example to start from (see Useful Resources below).
- **Beyond the starter template:** if your idea genuinely needs the tutor to track a student's progress across sessions, adapt its explanations over time, or reason in multiple steps before responding, a single stateless RAG endpoint won't get you there, look at building it as a proper agent (with memory/persistence, e.g. with Koog) rather than bolting session state onto a request/response server.

## Important Reminders

- You can use any programming language and technology you wish.
- Focus on timing: solving one problem well beats half-solving five.
- Don't use your API key for coding assistance; it's for the models in your solution only, and will be blocked if used otherwise. For coding assistance, use the agents in JetBrains Air instead (Junie Lite is free).

## Judging Criteria

Your submission will be evaluated based on the following criteria (in order of priority):

1. **Implementation and Proof of Concept:** does the tool actually run and teach a real CS/programming concept end-to-end, not just answer isolated questions?
2. **User Experience and Interface:** is it usable by an actual student or teacher, not just by whoever's testing it from the inside? Clarity of feedback matters as much as correctness.
3. **Innovation and Creativity:** originality of the pedagogical approach, how the AI's role in the teaching-and-learning loop was designed (including, where relevant, the teacher's role), not just which model was used.
4. **Technical Features:** depth beyond single-shot RAG where relevant: session memory, multi-step diagnosis of a student's errors or of patterns across a group, code/block-based interaction, plugin or KInference integration.
5. **Agentic Development Process:** did agents in JetBrains Air do real work on the project while you reviewed and steered them, rather than you accepting everything they produced? Just like your tool should keep the teacher in the loop, keep yourself in the loop with your agents. Extra credit for multi-agent workflows, such as different agents on different parts or a comparison of their results.
6. **Presentation:** clarity of the demo and of how the design choices serve teaching (of both teachers and students) rather than just answering.

## Useful Resources

### Air and agents

- [Air in JetBrains IDEs](https://www.jetbrains.com/air/ides/) and the [Air plugin](https://plugins.jetbrains.com/plugin/33314-air)
- [Junie](https://junie.jetbrains.com/): free Junie Lite option

### Building an ACP agent

- [Agent Client Protocol](https://agentclientprotocol.com): the specification
- [ACP Kotlin SDK](https://github.com/agentclientprotocol/kotlin-sdk)
- [ACP Registry](https://agentclientprotocol.com/registry): existing agents and how to submit your own
- [Koog ACP guide](https://docs.koog.ai/agent-client-protocol/): build an ACP agent in Kotlin and connect it to the IDE (beta, JVM only). It includes a ready-made acp-agent example in the [Koog repo](https://github.com/JetBrains/koog/tree/develop/examples/).
- Blog: [Koog x ACP](https://blog.jetbrains.com/ai/2026/02/koog-x-acp-connect-an-agent-to-your-ide-and-more/)

### Building a plugin

- [IDE Plugin Generator](https://plugins.jetbrains.com/generator): the fastest way to start. In IntelliJ IDEA 2026.1+ with Plugin DevKit, use File | New | Project | IDE Plugin.
- [IntelliJ Platform Plugin SDK documentation](https://plugins.jetbrains.com/docs/intellij/developing-plugins.html)
- Blog: [IDE Plugin Generator – The New Beginning](https://blog.jetbrains.com/platform/2026/07/ide-plugin-generator-the-new-beginning/)
