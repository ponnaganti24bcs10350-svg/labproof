
<<<<<<< HEAD
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5004/api";
=======
const API_BASE = "http://localhost:5003/api";
>>>>>>> e3cb03d6e4b238e8cc56fa071a0a041a7c15eacf

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...options.headers,
  };

<<<<<<< HEAD
  const response = await fetch(`${API_BASE_URL}${path}`, {
=======
  const response = await fetch(`${API_BASE}${path}`, {
>>>>>>> e3cb03d6e4b238e8cc56fa071a0a041a7c15eacf
    ...options,
    headers,
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(`INVALID_SERVER_RESPONSE_${response.status}`);
  }

  if (!response.ok) {
    throw new Error(
      data.error ||
        data.errors?.join(", ") ||
        data.message ||
        "API_REQUEST_FAILED"
    );
  }

  return data;
}

export const api = {
  listExperiments() {
    return request("/experiments");
  },

  getExperiment(id) {
    return request(`/experiments/${id}`);
  },

  createExperiment(payload) {
    return request("/experiments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateExperiment(id, payload) {
    return request(`/experiments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteExperiment(id) {
    return request(`/experiments/${id}`, {
      method: "DELETE",
    });
  },

  validateIdentity(id) {
    return request(`/experiments/${id}/validate-identity`, {
      method: "POST",
    });
  },

  confirmObservation(experimentId, observationId, payload) {
    return request(
      `/experiments/${experimentId}/observations/${observationId}/confirm`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  verifyExperiment(id) {
    return request(`/experiments/${id}/verify`, {
      method: "POST",
    });
  },

  uploadWesternBlot(file) {
    if (!file) {
      throw new Error("PLEASE_SELECT_AN_IMAGE_FILE");
    }

    if (typeof File !== "undefined" && !(file instanceof File)) {
      throw new Error("PLEASE_SELECT_AN_IMAGE_FILE");
    }

    const formData = new FormData();
    formData.append("image", file);

    return request("/images/western-blot", {
      method: "POST",
      body: formData,
    });
  },
};
