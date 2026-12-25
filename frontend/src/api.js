import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "https://labproof.onrender.com/api",
});

api.listExperiments = async () => {
  const response = await api.get("/experiments");
  return response.data;
};

api.createExperiment = async (experimentData) => {
  const response = await api.post("/experiments", experimentData);
  return response.data;
};

api.getExperiment = async (experimentId) => {
  const response = await api.get(`/experiments/${experimentId}`);
  return response.data;
};

api.updateExperiment = async (experimentId, updates) => {
  const response = await api.patch(`/experiments/${experimentId}`, updates);
  return response.data;
};

api.verifyExperiment = async (experimentId) => {
  const response = await api.post(`/experiments/${experimentId}/verify`);
  return response.data;
};

api.draftProtocolWithAI = async (protocolText) => {
  const response = await api.post("/ai/protocol-draft", {
    protocolText,
  });
  return response.data;
};

export const uploadWesternBlot = async (experimentId, formData) => {
  try {
    const response = await api.post(
  "/images/western-blot",
  formData
);

    return response.data;
  } catch (error) {
    const data = error.response?.data;

    if (
      error.response?.status === 409 &&
      data?.error === "DUPLICATE_IMAGE"
    ) {
      return {
        success: true,
        duplicate: true,
        message: "This image is already registered in this experiment.",
        artifactId: data.artifactId,
        sha256: data.sha256,
      };
    }

    throw error;
  }
};

api.uploadWesternBlot = async (file, experimentId, sampleId) => {
  const formData = new FormData();

  formData.append("image", file);
  formData.append("experimentId", experimentId);
  formData.append("sampleId", sampleId);

  return await uploadWesternBlot(experimentId, formData);
};

export default api;
