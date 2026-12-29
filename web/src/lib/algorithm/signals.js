// docs/time-series.md and source/time_series.py pin the library and checkpoints.
const source =
  "https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3";

export function signalScenes(id, current) {
  const machine = `Machine ${current.id}`;
  const day = current.vibration.slice(0, 24);
  const last = day[23].toFixed(2);
  if (id === "anomaly") {
    return [
      {
        label: "Align sensors",
        title: "What happened at the same hour?",
        explain:
          "Each hour gives us four readings. A pressure reading might look ordinary by itself yet be unusual for the rotation speed at that moment.",
        apply: `Follow the four lines to 06:00 on 19 April. ${machine} recorded vibration of ${last}. The other three readings belong to the same row.`,
        detail:
          "The lab orders the rows by time, checks that they are one hour apart and passes only the four numeric columns to Kumo Anomaly. It keeps timestamps to identify scores later. The model needs no failure labels.",
        ref: 0,
      },
      {
        label: "Scale and group",
        title: "Put each sensor on a common scale",
        explain:
          "Rotation and vibration use different scales. Kumo measures where each reading falls between that sensor’s low and high, then groups consecutive hours into windows.",
        apply: `See where ${last} falls in ${machine}’s 100 hours of vibration. Four slots hold the sensors. The remaining 36 hold zeros and do not count toward the score.`,
        detail:
          "This checkpoint expects 40 features and at least 40 rows. For wider inputs, principal component analysis (PCA) combines columns into 40 components that preserve as much variation as possible. Narrow inputs get padding. The lab uses one 100-hour window.",
        resource: [
          "match_target_dim",
          source + "/Kumo-Anomaly/sdk/inference_ad.py#L154-L231",
        ],
      },
      {
        label: "Mask blocks",
        title: "Hide ten hours at a time",
        explain:
          "Cover alternating blocks across all four sensors, then swap which blocks are hidden. This gives the model a chance to reconstruct every hour without seeing the answer for that hour.",
        apply: `For ${machine}, cover 11:00 through 20:00 on 18 April. The blocks on either side remain visible in this pass.`,
        detail:
          "Each mask divides 100 hours into ten blocks. The model can use observations on either side of a gap within the window. A score for an earlier hour can therefore use information that became available later, up to the 06:00 cutoff.",
        ref: 1,
      },
      {
        label: "Denoise",
        title: "Rebuild the gap from noise",
        explain:
          "Start with random noise in the gap. At each step, the model uses visible readings to remove a little noise. Repeating the process gives several plausible versions of the missing block.",
        apply: `The teal line shows ${machine}’s recorded vibration around the gap. The blue line illustrates one possible reconstruction. The lab requests 15 samples for each hidden reading.`,
        detail:
          "This is conditional diffusion. Embeddings identify the time step, sensor and diffusion step. Transformer layers compare times and sensors, while residual connections carry earlier information forward. For each sensor and hour, the middle of the 15 sampled values becomes the reconstruction.",
        ref: 2,
      },
      {
        label: "Measure error",
        title: "How far off was the reconstruction?",
        explain:
          "Uncover the real readings. For each sensor, measure the gap between the scaled reading and its reconstruction. Average the four gaps to get that hour’s anomaly score.",
        apply: `The teal dots show ${machine}’s readings at 06:00, including vibration of ${last}, scaled to the 100-hour range. The blue dots are example estimates for practicing the calculation.`,
        detail:
          "Mean absolute error counts a miss in either direction as positive. The gaps total 0.80, so the score is 0.80 ÷ 4 = 0.20. That number measures reconstruction error and cannot tell us the probability of failure.",
        ref: 3,
      },
      {
        label: "Flag hours",
        title: "Which hours deserve a closer look?",
        explain:
          "The model adjusts the threshold as operating conditions change. A large miss can stand out in a steady period even if the same miss is common during a more variable one.",
        apply: `The first peak stays below the dashed line. The second clears both checks. On ${machine}, a flag of 1 would direct a technician to inspect all four readings at that hour.`,
        detail:
          "The lab uses Segmented Confidence Sequences (SCS). It checks whether a score falls outside the local range for its segment and exceeds the 95th percentile of all scores. Both tests must pass. A flag alone cannot identify a cause or establish when a live alert would have fired.",
        resource: [
          "SCSThreshold.detect_anomalies",
          source + "/Kumo-Anomaly/utils/adaptive_threshold.py#L369-L424",
        ],
      },
    ];
  }

  return [
    {
      label: "Choose history",
      title: "Where does the known history end?",
      explain:
        "Choose a signal to predict and keep its readings in time order. An input mask tells the encoder which parts of the history it can use.",
      apply: `${machine}’s last known vibration is ${last} at 06:00 on 19 April. The chart expands the last 24 of 512 hourly readings. The next estimate is due at 07:00.`,
      detail:
        "The lab requires 512 consecutive, finite readings. All are available, so the input mask is open throughout. The default library can fill missing targets with zero, which could make a recording gap look like a drop in vibration.",
      ref: 0,
    },
    {
      label: "Make patches",
      title: "Group eight readings into a patch",
      explain:
        "A patch is a short stretch of readings in their original order. This lets a rise followed by a dip stay distinct from a steady signal with the same average.",
      apply: `${machine}’s final patch begins at ${day[16].toFixed(2)} at 23:00 and ends at ${last} at 06:00. Trace the six readings in between.`,
      detail:
        "The model normalizes the signal and divides it into non-overlapping groups of eight. A stride of eight means each patch starts eight hours after the last one. The 512 hourly readings therefore become 64 patches.",
      ref: 1,
    },
    {
      label: "Add position",
      title: "Keep both the shape and its place",
      explain:
        "The model converts each patch into a list of numbers called an embedding. It adds a position signal so that the same shape carries a different meaning near the start and near the end of the history.",
      apply: `On ${machine}, the patch ending at 14:00 on 18 April is number 62. The one ending at 06:00 on 19 April is number 64. The diagram shows how their positions enter the model.`,
      detail:
        "A learned linear projection maps eight normalized values into a vector. The model adds a positional embedding of the same length. The colored blocks illustrate this operation without displaying internal model values.",
      ref: 1,
    },
    {
      label: "Read patterns",
      title: "Compare patches across time",
      explain:
        "A pretrained transformer compares each patch with the rest of the history. This is self-attention. It can draw on a distant pattern as well as the patch immediately before it.",
      apply: `Did ${machine}’s vibration change in a similar way earlier? The curved lines show how earlier patches can contribute to the last one. Measuring each contribution requires a model run.`,
      detail:
        "The MOMENT encoder uses several attention heads to combine information from other positions. Feed-forward layers refine each patch’s representation. Residual connections preserve earlier information, and normalization keeps the scale stable across layers.",
      ref: 2,
    },
    {
      label: "Relate sensors",
      title: "What could another sensor add?",
      explain:
        "An extra signal measured at the same time is a covariate. Cross-channel attention lets the model compare sensors over the same stretch of time.",
      apply: `The lab passes only ${machine}’s vibration. In a separate experiment, pressure could help the model distinguish two similar vibration patterns under different loads.`,
      detail:
        "Cross-channel attention is on by default. After the encoder processes each channel over time, this layer combines channels at matching patch positions. With only vibration in the lab input, there is no second sensor to compare.",
      ref: 2,
    },
    {
      label: "Predict 24 hours",
      title: "Estimate a full day in one pass",
      explain:
        "The forecast head turns the encoded history into future readings. The lab keeps the first 24 estimates and pairs each with its hour.",
      apply: `For ${machine}, the first slot is 07:00 on 19 April and the last is 06:00 on 20 April. The slots show the requested times. A model run supplies the values.`,
      detail:
        "The head produces 72 steps directly, and the model restores the target’s scale. Longer requests feed predictions back into a sliding history to generate another block. This 24-hour request needs no feedback loop.",
      ref: 3,
    },
    {
      label: "Optional retrieval",
      title: "Could an older pattern help?",
      explain:
        "An optional search finds older windows resembling the current one. What actually followed those matches gives a second estimate, which the model can blend with its direct forecast.",
      apply: `The lab uses the direct forecast for ${machine}. To try retrieval, include a shared sensor such as pressure in both histories and use only archive examples whose next day is already known by 06:00.`,
      detail:
        "Domain-Aware Representation and Retrieval (DARR) needs the same timestamp and target columns plus at least one shared covariate. A weight α gives the direct forecast its share and 1 − α gives the retrieved estimate its share. Test both methods on the same held-out hours because retrieval can increase error.",
      resource: [
        "perform_forecasting",
        source + "/Kumo-Forecast/sdk/forecasting.py#L2907-L2944",
      ],
    },
  ];
}
