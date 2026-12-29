// The explanations apply the official figures to this lab's maintenance questions.
export const figureGuide = {
  tabular: {
    title: "How can a table predict one missing answer?",
    alt: "Cell embeddings feed a row and column encoder. Labeled examples guide the prediction for a new row.",
    read: "Start with a cell like average vibration. The model encodes its value and whether it is missing. Attention across columns and rows lets the model interpret that value alongside the other readings and examples.",
    apply:
      "In the lab, a query row has measurements and an empty outcome. The model uses labeled machine histories to score a failure within a day. No separate training run is needed.",
  },
  relational: {
    title: "What does a linked warning add?",
    alt: "Task rows link to related tables. A table encoder and messages along the links provide context for predicting a query.",
    read: "NVIDIA illustrates the links with users, orders and items. Follow a key from one row to its related records. The model encodes each row, then passes information along those links to build a representation of each case.",
    apply:
      "Replace a customer with a machine and orders with warnings. Two warnings with different codes remain separate records. Labeled cases help the model score the new machine history.",
  },
  anomaly: {
    title: "How surprising is this reading?",
    alt: "Multichannel readings are masked, reconstructed by diffusion and compared with observations to produce anomaly scores.",
    read: "Cover part of a sensor trace. A diffusion model starts with noise and gradually reconstructs the hidden values using the visible readings. Complementary masks let it estimate the other parts too.",
    apply:
      "A large gap between the measured and reconstructed readings raises the anomaly score. A threshold can flag a time for review. A flag alone cannot tell us whether a component will fail.",
  },
  forecast: {
    title: "How does a history become a forecast?",
    alt: "A time series is split into patches. A transformer encodes their positions and a prediction head produces future values.",
    read: "Read the line from past to future. The model groups nearby readings into patches, keeps track of their order and uses attention to compare patterns across the history.",
    apply:
      "The forecast head translates those patterns into future readings. Here we use the last 512 hourly vibration readings to estimate the next 24. Later measurements let us check the error.",
  },
  transaction: {
    title: "What can a sequence teach more than once?",
    alt: "Financial event sequences train an encoder. A reusable embedding feeds task-specific prediction heads.",
    read: "Follow one account in NVIDIA’s example. A model learns from the order and content of past transactions by predicting what comes next. It compresses that history into a vector of numbers called an embedding.",
    apply:
      "For equipment, the sequence might contain alarms and replacements. A model trained on those events could feed separate predictors for breakdowns and future alarms. The financial recipe needs training on the new event definitions.",
  },
  "transaction-detail": {
    title: "How do fields become a history?",
    alt: "An encoder represents each event before a sequence model learns the order of events.",
    read: "The first level handles fields within one event, such as a payment amount and merchant. The next level processes the ordered events belonging to one account.",
    apply:
      "For a maintenance log, keep fields from one repair together. Then order the repairs for each machine, preserving ties when the log cannot tell us which came first.",
  },
  "tabular-language-predictor": {
    title: "How does a definition change a prediction?",
    alt: "The tabular encoder and projector create soft tokens. A prompt combines these with words and the query for a language model.",
    read: "The encoder reads the new row alongside labeled examples. A projector turns eight views of that row into eight soft tokens. These are numerical inputs a language model can read alongside words.",
    apply:
      "The prompt combines those tokens with the new row and a definition such as “age is measured in years”. The language model scores the possible labels. Compare the same examples with and without the definitions.",
  },
  engine: {
    title: "How does a graph reach the model?",
    alt: "DiskGraph stores connected records. The data loader samples batches for graph model training or inference on the GPU.",
    read: "Start at storage. DiskGraph keeps a large graph on disk. The data loader gathers the neighborhood needed for each batch and moves it to the graphics processor.",
    apply:
      "For a machine, a batch might include earlier work orders and linked components. Your graph model learns from those batches. Kumo Engine handles data access and training infrastructure. The model you supply defines the prediction.",
  },
};
