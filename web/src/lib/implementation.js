// Selected source locations are independent of the figures in NVIDIA’s guides.
export const implementation = {
  tabular: {
    references: [
      {
        label: "Encode each value",
        symbol: "CellEmbedding._forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tabular/cell_embedding.py#L94-L109",
      },
      {
        label: "Combine the columns",
        symbol: "RowEmbedding.forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tabular/row_embedding.py#L200-L261",
      },
      {
        label: "Compare past examples",
        symbol: "ICLBlock.forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tabular/icl.py#L64-L186",
      },
      {
        label: "Estimate failure risk",
        symbol: "default_recipe",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tabular/recipe.py#L45-L65",
      },
    ],
    bring: {
      need: "Daily equipment summaries and dated failures for the following 24 hours.",
      example:
        "For a compressor, pair each morning’s average pressure with whether it failed by the next morning.",
      avoid:
        "An unfinished day can look failure-free. Use an example only after its entire 24-hour outcome is known.",
    },
  },
  relational: {
    references: [
      {
        label: "Link the records",
        symbol: "TaskGraph.from_input",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/relational/task.py#L26-L85",
      },
      {
        label: "Encode each event",
        symbol: "_KumoRelational.forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/relational/model.py#L455-L515",
      },
      {
        label: "Combine linked events",
        symbol: "InvariantGNN.forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/relational/invariant_gnn.py#L69-L132",
      },
      {
        label: "Compare machine histories",
        symbol: "ICLBlock._forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/tabiclv2/icl.py#L99-L156",
      },
    ],
    bring: {
      need: "Equipment records, dated events linked by equipment number and known outcomes for past cases.",
      example:
        "Link pressure alarms and valve replacements to the same compressor using its serial number.",
      avoid:
        "Reusing a full history can expose later repairs. Give each prediction its own snapshot with only records available at that time.",
    },
  },
  "tabular-language-predictor": {
    references: [
      {
        label: "Read the examples",
        symbol: "KumoLabsTLP._forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tlp/model.py#L313-L335",
      },
      {
        label: "Translate the summaries",
        symbol: "_Projector.forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tlp/model.py#L456-L479",
      },
      {
        label: "Add the descriptions",
        symbol: "KumoLabsTLP._table_summary",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tlp/model.py#L397-L442",
      },
      {
        label: "Score the answers",
        symbol: "_LMClassifier.forward",
        url: "https://github.com/NVIDIA/structured-data-models/blob/2054038a3c9f83537459b1b58fe1b8091f5b92cc/sdm/models/kumo/tlp/lm.py#L150-L188",
      },
    ],
    bring: {
      need: "Past examples of both outcomes, a new row and any verified definitions of the columns and labels.",
      example:
        "For a conveyor, explain that age counts operating hours since the belt was installed and that a failure means an unplanned stop within 24 hours.",
      avoid:
        "A later diagnosis can reveal the answer. Use only notes and definitions available when the prediction would be made.",
    },
  },
  anomaly: {
    references: [
      {
        label: "Align the readings",
        symbol: "perform_anomaly_analysis_with_diffusion",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Anomaly/sdk/anomaly_analysis.py#L104-L228",
      },
      {
        label: "Hide alternate blocks",
        symbol: "InferenceData._create_mask",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Anomaly/sdk/inference_ad.py#L340-L382",
      },
      {
        label: "Rebuild hidden readings",
        symbol: "TSDiffuser_base.dpm_solver_impute",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Anomaly/models/main_model.py#L553-L670",
      },
      {
        label: "Score each hour",
        symbol: "evaluate_ad_tesseract2",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Anomaly/sdk/inference_ad.py#L937-L1024",
      },
    ],
    bring: {
      need: "Time-ordered numeric readings for one machine, with the sensors sampled together. No failure labels are needed.",
      example:
        "On a cooling circuit, check whether pressure and flow look unusual together.",
      avoid:
        "Later readings can change an earlier score. To test a warning at 06:00, cut the history at 06:00 before scoring.",
    },
  },
  forecast: {
    references: [
      {
        label: "Select the history",
        symbol: "InferenceOnlyDataset",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Forecast/sdk/forecasting.py#L428-L477",
      },
      {
        label: "Group nearby hours",
        symbol: "PatchEmbedding",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Forecast/backbone.py#L372-L419",
      },
      {
        label: "Compare the patches",
        symbol: "BackboneModel.forecast",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Forecast/backbone.py#L738-L765",
      },
      {
        label: "Estimate 24 hours",
        symbol: "autoregressive_forecast",
        url: "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Forecast/sdk/forecasting.py#L659-L687",
      },
    ],
    bring: {
      need: "One regularly spaced measurement with timestamps. Keep at least 512 past rows for the default model and another 24 to check a 24-step forecast.",
      example:
        "For a chiller, use hourly outlet temperatures to estimate the temperature at each hour of the next day.",
      avoid:
        "The default software fills missing values with zero. Check gaps first so a lost reading does not look like a sudden drop.",
    },
  },
  transaction: {
    references: [
      {
        label: "Encode each payment",
        symbol: "TransactionFieldTokenizer.encode",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/experimental/kumo-transaction/src/tfm/features/tokenizers/financial.py#L444-L457",
      },
      {
        label: "Predict the next token",
        symbol: "NextEventLoss.forward",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/experimental/kumo-transaction/src/tfm/objectives/next_event.py#L28-L45",
      },
      {
        label: "Summarize the history",
        symbol: "LastTokenPoolModule.forward",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/experimental/kumo-transaction/src/tfm/pooling/last_token.py#L19-L23",
      },
      {
        label: "Test the summary",
        symbol: "evaluate_tabular_baselines",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/experimental/kumo-transaction/src/tfm/evaluation/tabular.py#L556-L592",
      },
    ],
    bring: {
      need: "Dated events grouped by machine, plus known outcomes for each prediction task. A short log may contain too few repeated patterns to learn from.",
      example:
        "For a compressor, reuse the history of pressure alarms and valve replacements to predict a breakdown or the next alarm type.",
      avoid:
        "On Machine 1, Error 2 and Error 3 both arrived at 06:00. Keep both in one time group so the model never learns an invented order.",
    },
  },
  engine: {
    references: [
      {
        label: "Link the records",
        symbol: "Graph.snapshot",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/kumo-engine/kumo/engine/graph.py#L820-L838",
      },
      {
        label: "Label past shifts",
        symbol: "PredictiveQuery.generate_training_table",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/kumo-engine/kumo/engine/pquery/predictive_query.py#L231-L254",
      },
      {
        label: "Gather earlier events",
        symbol: "DiskGraphEngine::sample_segment_edges",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/diskgraph/diskgraph-engine/src/engine.rs#L2640-L2725",
      },
      {
        label: "Train across machines",
        symbol: "NodeGNNLightningModule.train_step",
        url: "https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/kumo-core/src/kumo_core/train/node_gnn_module.py#L188-L239",
      },
    ],
    bring: {
      need: "Stable machine identifiers, dated readings and service records, and enough completed shifts with and without failures to train and test separately.",
      example:
        "For a new motor with little history, link motors by model number and test whether older motors’ records improve its 24-hour warning.",
      avoid:
        "Two machines can use the same component type. Link them by type and use a serial number only when tracking the same physical part.",
    },
  },
};
