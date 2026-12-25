
import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "https://labproof.onrender.com/api",
});

// List all experiments
api.listExperiments = async () => {
  const response = await api.get("/experiments");
  return response.data;
};

// Create an experiment
api.createExperiment = async (experimentData) => {
  const response = await api.post("/experiments", experimentData);
  return response.data;
};

// Get one experiment
api.getExperiment = async (experimentId) => {
  const response = await api.get(`/experiments/${experimentId}`);
  return response.data;
};

// Update an experiment
api.updateExperiment = async (experimentId, updates) => {
  const response = await api.patch(
    `/experiments/${experimentId}`,
    updates
  );
  return response.data;
};

// Verify an experiment
api.verifyExperiment = async (experimentId) => {
  const response = await api.post(
    `/experiments/${experimentId}/verify`
  );
  return response.data;
};

// AI protocol drafting
api.draftProtocolWithAI = async (protocolText) => {
  const response = await api.post("/ai/protocol-draft", {
    protocolText,
  });
  return response.data;
};

// Upload Western Blot image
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

// Upload helper used by App.jsx
api.uploadWesternBlot = async (file, experimentId, sampleId) => {
  const formData = new FormData();

  formData.append("image", file);
  formData.append("experimentId", experimentId);
  formData.append("sampleId", sampleId);

  return await uploadWesternBlot(experimentId, formData);
};
// Confirm or reject an observation review
api.confirmObservation = async (
  experimentId,
  observationId,
  reviewData
) => {
  const response = await api.post(
    `/experiments/${experimentId}/observations/${observationId}/confirm`,
    reviewData
  );

  return response.data;
};
// Validate experiment sample identity
api.validateIdentity = async (experimentId) => {
  const response = await api.post(
    `/experiments/${experimentId}/validate-identity`
  );

  return response.data;
};
export default api;
