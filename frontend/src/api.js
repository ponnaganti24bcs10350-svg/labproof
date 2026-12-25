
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

api.uploadWesternBlot = async (file, experimentId, sampleId) => {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("experimentId", experimentId);
  formData.append("sampleId", sampleId);

  const response = await api.post("/images/western-blot", formData);
  return response.data;
};

api.draftProtocolWithAI = async (protocolText) => {
  const response = await api.post("/ai/protocol-draft", {
    protocolText,
  });
  return response.data;
};
api.verifyExperiment = async (experimentId) => {
  const response = await api.post(`/experiments/${experimentId}/verify`);
  return response.data;
};
export default api;
