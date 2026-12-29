export default {
  webServer: [
    {
      command:
        'KUMO_IGNORE_ENV_FILE=1 PORT=4397 NVIDIA_API_KEY="" KUMO_ENDPOINT=https://invalid.invalid KUMO_API_KEY="" npm start',
      url: "http://127.0.0.1:4397",
      timeout: 12000,
    },
    {
      command:
        "KUMO_IGNORE_ENV_FILE=1 PORT=4398 NVIDIA_API_KEY= KUMO_ENDPOINT=http://invalid.invalid KUMO_API_KEY=fixture npm start",
      url: "http://127.0.0.1:4398",
    },
  ],
  use: { baseURL: "http://127.0.0.1:4397" },
  timeout: 12000,
};
