const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5004/api";

async function request(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      `API request failed (${response.status})`
    );
  }

  return data;
}

export const api = {
  draftProtocolWithAI(protocolText) {
    return request("/ai/protocol-draft", { method: "POST", body: JSON.stringify({ protocolText }) });
  },

  listExperiments() {
    return request("/experiments");
  },

  getExperiment(id) {
    return request(`/experiments/${id}`);
  },

  createExperiment(experiment) {
    return request("/experiments", {
      method: "POST",
      body: JSON.stringify(experiment),
    });
  },

  updateExperiment(id, updates) {
    return request(`/experiments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    });
  },

  validateIdentity(id) {
    return request(`/experiments/${id}/validate-identity`, {
      method: "POST",
    });
  },

  verifyExperiment(id) {
    return request(`/experiments/${id}/verify`, {
      method: "POST",
    });
  },

  confirmObservation(experimentId, observationId, confirmation) {
    return request(
      `/experiments/${experimentId}/observations/${observationId}/confirm`,
      {
        method: "POST",
        body: JSON.stringify(confirmation),
      }
    );
  },

  uploadWesternBlot(file, experimentId, sampleId) {
    const formData = new FormData();

    formData.append("image", file);
    formData.append("experimentId", experimentId);
    formData.append("sampleId", sampleId);

    return request("/images/western-blot", {
      method: "POST",
      body: formData,
    });
  },
};

export default api;