// One source for the learning journey, diagram panels and developer references.
export const lessons = [
  {
    id: "tabular",
    name: "Tabular",
    fullName: "Kumo Tabular",
    question: "Should the planner inspect this machine today?",
    title: "Estimate failure risk",
    brief:
      "Start with one row per machine. Which machines might need an inspection in the next 24 hours?",
    lead: "A maintenance team can only inspect a few machines each morning. They need to know which ones are most likely to break down in the next 24 hours.",
    topic: "Predict a failure",
    point:
      "An error is a warning. A failure is a recorded breakdown. A warning on its own does not mean a breakdown is coming.",
    inputs: ["One summary row", "One row", "table"],
    method: ["Kumo Tabular", "Tabular", "examples"],
    output: ["Risk of failure", "Risk", "risk"],
    begin:
      "We stop reading the log at 06:00. The time tells us which records are available. What we want to predict is whether at least one component will fail by 06:00 tomorrow.",
    record:
      "Make one row for each machine at the start of a shift. Include its age, the last day’s average readings and how many warning records it produced. Each column describes something the team already knows.",
    traditional:
      "A common alternative is to train a classifier such as XGBoost on the same columns. Kumo Tabular lets us try the task with labeled examples without first training a new model for that task.",
    answer:
      "The model would give a score for failure within 24 hours. The application could rank machines by this score so the planner knows where to look first.",
    limit:
      "A risk score would not tell us which component is faulty or exactly when it will fail.",
    test: "One breakdown tells us the right answer for one case. To judge a model, compare how many failures it catches across later shifts while allowing the same number of false alarms.",
    next: "What did we lose by counting the errors?",
    methodExample:
      "For this task, a worked example is a machine summary paired with a known answer, such as “a component failed within 24 hours.” Only past examples whose full day has already elapsed can be used.",
    inputExample: null,
    comparison: "XGBoost",
    guide:
      "https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-tabular",
    repository:
      "https://github.com/NVIDIA/structured-data-models/blob/main/examples/tabular/quickstart.py",
    example: "Quickstart",
    skill:
      "https://github.com/NVIDIA/structured-data-models/blob/main/skills/sdm-tabular-prediction/SKILL.md",
    skillTitle: "Prediction",
    why: "The planner already has one row per machine and earlier examples with known outcomes. Kumo Tabular can use those examples directly, so the team can try a new prediction without fitting a separate model first.",
  },
  {
    id: "relational",
    name: "Relational",
    fullName: "Kumo Relational",
    question: "Would the service history change the warning?",
    title: "Keep the event history",
    brief:
      "A count hides which errors occurred. Would the individual reports and repair dates improve the same warning?",
    lead: "Two machines can have the same number of warnings. One might have repeated the same error for weeks. The other might have reported two different problems this morning.",
    topic: "Look behind a count",
    point:
      "Keep the 24-hour failure question unchanged. Change how much of the machine’s history the model can see.",
    inputs: ["Linked tables", "Records", "links"],
    method: ["Kumo Relational", "Relational", "network"],
    output: ["Risk of failure", "Risk", "risk"],
    begin:
      "The first lesson used a count for all the warnings. Now the model can follow the machine number to individual records. This lets us test whether the extra detail matters.",
    record:
      "A machine number works like a folder label. It connects the equipment record to readings, warnings, replacements and failures. Keep every event, even if two records share an hour.",
    traditional:
      "A developer could decide which events matter, calculate columns by hand and join them to one table. Compare that work with using the linked records directly.",
    answer:
      "The answer would still be a risk of failure in the next 24 hours. We can place it beside the estimate based on a single row because both refer to the same machine, hour and outcome.",
    limit:
      "Linking records gives the model more information to consider. Only a fair test can tell us whether that information helped.",
    test: "Use the same fleet and the same dates for both approaches. Compare missed failures at an equal false alarm rate, then compare the work needed to prepare the inputs.",
    next: "What if nobody labeled unusual behavior?",
    methodExample:
      "A code such as Error 2 can now travel with its time and its machine number. That lets the model consider a warning alongside the repairs that came before it.",
    inputExample: null,
    comparison: "Manual joins and XGBoost",
    guide:
      "https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-relational",
    repository:
      "https://github.com/NVIDIA/structured-data-models/tree/main/sdm/models/kumo/relational",
    example: "Implementation",
    skill:
      "https://github.com/NVIDIA/structured-data-models-client/blob/main/skills/sdm-relational/SKILL.md",
    skillTitle: "Client prediction",
    why: "The warning code and the time since a repair may matter. Kumo Relational can use records connected by machine number without asking us to pick every count or time interval in advance.",
  },
  {
    id: "anomaly",
    name: "Anomaly",
    fullName: "Kumo Anomaly",
    question: "Is anything unusual happening right now?",
    title: "Spot unusual behavior",
    brief:
      "Set aside the failure labels. Which hours look strange when we look at all four readings together?",
    lead: "A technician might notice that pressure is high for the current rotation speed, even if both readings look normal on their own.",
    topic: "Find a change worth checking",
    point:
      "“Unusual” and “about to fail” are different claims. An unusual hour is a reason to investigate.",
    inputs: ["Four signals by hour", "Signals", "wave"],
    method: ["Kumo Anomaly", "Anomaly", "mask"],
    output: ["Unusual hours", "Flags", "flag"],
    begin:
      "We want to find hours that break the machine’s usual pattern. We can start with the readings alone, even if no one marked earlier hours as normal or abnormal.",
    record:
      "Keep voltage, rotation, pressure and vibration together at each hour and sort the readings by time. Use only the history available at the pause. Leave the repair and failure logs aside for now.",
    traditional:
      "A simpler rule checks whether each signal crosses a limit. A model that examines all four signals can also look for unusual combinations.",
    answer:
      "Each hour would receive a score for how unusual it looks. A threshold can turn that score into a flag. A technician can use the flagged times to decide which readings to investigate.",
    limit:
      "A high score is not a probability of failure. These records have no expert labels for unusual hours.",
    test: "For a maintenance warning, check how often a flag comes before a later failure and how much time it gives. Count false alarms too. The later failure log cannot tell us which exact hours were unusual.",
    next: "Can we look ahead instead?",
    methodExample:
      "Suppose pressure and rotation each look ordinary by themselves. If they seldom occur together, the combination could still surprise the model.",
    inputExample:
      "If the team has no examples marked “unusual,” it can still start with the readings themselves.",
    comparison: "A rolling threshold",
    guide:
      "https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-anomaly",
    repository:
      "https://github.com/NVIDIA/Kumo-TS/blob/main/Kumo-Anomaly/README.md",
    example: "Examples",
    skill:
      "https://github.com/NVIDIA/skills/blob/main/skills/tao-finetune-kumo-anomaly/SKILL.md",
    skillTitle: "TAO fine-tuning",
    why: "The technicians have sensor readings but no list of every strange hour. Kumo Anomaly can look for patterns that differ from normal operation across several readings together.",
  },
  {
    id: "forecast",
    name: "Forecast",
    fullName: "Kumo Forecast",
    question: "What might vibration look like over the next 24 hours?",
    title: "Forecast the next day",
    brief:
      "Move from spotting a change to estimating how vibration will evolve, hour by hour.",
    lead: "A technician planning the next shift wants to know when vibration might rise or settle down. An alert about the past cannot tell us what to expect next.",
    topic: "Look ahead one hour at a time",
    point:
      "Here the answer is a series of 24 numbers. A failure warning would need a separate rule and a separate test.",
    inputs: ["Past vibration", "History", "wave"],
    method: ["Kumo Forecast", "Forecast", "future"],
    output: ["24 hourly estimates", "24 values", "curve"],
    begin:
      "We will use earlier vibration readings to estimate the next 24. A planner could use that outlook to schedule a closer look during the hours of greatest concern.",
    record:
      "Keep each reading and its time together. The chart shows the last day for clarity. The proposed forecast uses a longer history. We hide the following 24 readings until we check the answer.",
    traditional:
      "For a simple comparison, take the average vibration over the last 24 hours. Use that one value for every hour ahead. We can calculate this estimate directly from the records.",
    answer:
      "The model would return 24 estimates with their times. A curve would show whether vibration is expected to rise or settle. When we reveal the readings, the dashed comparison line will show the past average.",
    limit:
      "A forecast of vibration can help plan monitoring. It needs a tested alert rule before it can warn of a failure.",
    test: "Compare each estimate with the reading recorded at that hour. Take the size of each miss, ignoring its sign, and average the 24 misses. A smaller average means a closer forecast.",
    next: "Can we learn from the order of repairs?",
    methodExample:
      "The model can give different estimates for 07:00 and 08:00. That matters when a short rise would disappear in a daily average.",
    inputExample:
      "Start with a useful comparison. What if vibration simply stays near its average for the last day?",
    comparison: "A flat forecast",
    guide:
      "https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-forecast",
    repository:
      "https://github.com/NVIDIA/Kumo-TS/blob/main/Kumo-Forecast/README.md",
    example: "Examples",
    skill:
      "https://github.com/NVIDIA/skills/blob/main/skills/tao-finetune-kumo-forecast/SKILL.md",
    skillTitle: "TAO fine-tuning",
    why: "The technician needs a value for each hour ahead. Kumo Forecast uses the order and spacing of past measurements so a rise at the start of the shift can be distinguished from a rise at the end.",
  },
  {
    id: "transaction",
    name: "Transaction",
    fullName: "Kumo Transaction",
    question: "Can one event history help us answer several questions?",
    title: "Learn from event order",
    brief:
      "An error before a repair tells a different story from an error afterwards. Can we reuse that pattern?",
    lead: "Imagine an error disappears after a repair. Now imagine it returns the next day. The error count and repair count can be identical, yet the follow-up is different.",
    topic: "Learn a reusable description",
    point:
      "This is a training idea for equipment histories. The public recipes start with financial events. No equipment model has been trained here.",
    inputs: ["Ordered events", "Events", "sequence"],
    method: ["Kumo Transaction", "Transaction", "encoder"],
    output: ["Reusable pattern", "Pattern", "vector"],
    begin:
      "We want a model to learn common sequences once. We could then test whether that knowledge helps predict a failure and also helps anticipate the next kind of error.",
    record:
      "Read warnings and replacements in time order for each machine. Events stamped with the same hour belong together. The records cannot tell us which of those happened first.",
    traditional:
      "We could build a separate model for each question. The alternative here is to learn a shared description of the history and reuse it across tasks.",
    answer:
      "A trained model would turn each machine’s history into a short list of numbers that describes its patterns. A separate predictor could use those numbers for a specific question.",
    limit:
      "The numbers describe history. They are not a warning by themselves.",
    test: "Train on earlier histories and test on unseen ones. Shuffle event order while keeping event counts fixed. If the result stays the same, we have little evidence that order added value.",
    next: "What if the record needs an explanation?",
    methodExample:
      "The public recipe learns from card payments. In the next step, follow how it learns an event history, then consider which parts might transfer to maintenance.",
    inputExample:
      "The last lesson used measurements at regular intervals. Here the gaps between events and the order of repairs matter.",
    comparison: "Separate sequence models",
    guide:
      "https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-transaction",
    repository:
      "https://github.com/NVIDIA/kumo-engine/blob/main/packages/experimental/kumo-transaction/recipes/README.md",
    example: "Training recipes",
    why: "The team wants to reuse event histories for several prediction tasks. Kumo Transaction offers training recipes for learning a numerical description of a sequence. Applying them to equipment would require adapting the event definitions and training on a larger history.",
  },
  {
    id: "tabular-language-predictor",
    name: "Tabular Language Predictor",
    fullName: "Tabular Language Predictor",
    question: "Would explaining the columns help the model?",
    title: "Add meaning to the data",
    brief:
      "Some columns are hard to interpret. Can a short description help when we have few examples?",
    lead: "A column called “age” could mean years in service or hours since a repair. A person would ask what it measures. We can give the model the same help.",
    topic: "Use words alongside examples",
    point:
      "We can explain what a field means. The data does not tell us the cause of each error, so we should leave that unknown.",
    inputs: ["Rows and descriptions", "Rows + text", "words"],
    method: ["Tabular Language Predictor", "Language", "language"],
    output: ["Chance of each outcome", "Chances", "risk"],
    begin:
      "Return to the first question about failure. Keep only a small set of past examples. Try adding verified descriptions of the columns and the task to see if they help.",
    record:
      "Use identical example rows for both tests. Explain the units of age and how the warning count is calculated. Leave out information written after the event we are trying to predict.",
    traditional:
      "Start with the same rows alone. Then test the language predictor with and without the descriptions. This helps isolate whether the words contributed anything.",
    answer:
      "The model would give a probability for each possible answer. Here the choices are “failure within 24 hours” and “no failure within 24 hours.” The planner can use the first probability to rank machines.",
    limit:
      "A technician’s diagnosis written after the breakdown would give away the answer. It cannot be part of the description.",
    test: "Repeat the comparison with several small sets of past examples. On the same unseen cases, check whether the added descriptions consistently help catch failures without more false alarms.",
    next: "When would we build our own model?",
    methodExample:
      "The examples show which rows led to a failure. The words explain what the numbers in each row mean. Both help the model weigh the possible answers.",
    inputExample:
      "What does “age” mean in this table? Would the answer change if it were measured in months instead of years?",
    comparison: "Rows without descriptions",
    guide: "https://docs.nvidia.com/sdgm/structured-data-models/models/tlp",
    repository:
      "https://github.com/NVIDIA/structured-data-models/tree/main/sdm/models/kumo/tlp",
    example: "Implementation",
    why: "With very few examples, it can be hard to tell what a field measures. This predictor can use descriptions of the task and columns alongside the examples. That makes it possible to test whether those explanations improve the prediction.",
  },
  {
    id: "engine",
    name: "Engine",
    fullName: "Kumo Engine",
    question: "When should we train our own fleet model?",
    title: "Train across the fleet",
    brief:
      "Bring the records together. When would a model trained on our own fleet be worth building?",
    lead: "Suppose one machine’s history is too short to be useful on its own. Other machines of the same model may have faced similar problems.",
    topic: "Decide when to build",
    point:
      "Kumo Engine helps build and train a model. A trained model would make predictions later, in a separate operation.",
    inputs: ["Machines and events", "Links", "links"],
    method: ["Kumo Engine", "Engine", "network"],
    output: ["Training batches", "Batches", "batch"],
    begin:
      "We want to learn from connections across the fleet. The developer chooses which relationships to include and what a successful warning would look like.",
    record:
      "Link machines to their dated records and the types of components replaced. Two machines that mention component type 3 do not necessarily share a physical part. That distinction matters when building the connections.",
    traditional:
      "A simpler model could use one summary row per machine. Training on connected records also takes engineering time and computing resources. Measure both.",
    answer:
      "The engine prepares groups of related records. A training program uses those groups to fit a custom model. Once trained, that model could score machines it has never seen.",
    limit:
      "This 100-machine example is useful for checking the connections. It cannot establish an advantage at industrial scale.",
    test: "Reserve some machines and later dates for testing. Compare early warnings, false alarms, training time and computing cost. Keep the simpler approach if it meets the team’s needs.",
    next: "Return to the learning journey",
    methodExample:
      "Finding related events is one job. Learning which of them matter for future failures is a separate job for the graph model.",
    inputExample:
      "A shared model number lets us find similar equipment. We still need to decide which records are relevant to this particular machine.",
    comparison: "A table of summaries",
    guide:
      "https://docs.nvidia.com/sdgm/kumo-engine/get-started-with-kumo-engine/overview",
    repository: "https://github.com/NVIDIA/kumo-engine",
    example: "Repository",
    skill:
      "https://github.com/NVIDIA/kumo-engine/blob/main/skills/kumo-data-science/SKILL.md",
    skillTitle: "Data science",
    why: "When the team needs to train a model over connected records, repeatedly finding the right history for each machine can be expensive. Kumo Engine can prepare those groups of records and supply them to a training program.",
  },
];
