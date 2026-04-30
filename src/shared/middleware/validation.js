// Shared request validation middleware helpers.
// These are intentionally lightweight; you can plug in Joi/Zod/Yup schemas later.

export const validateRequest = (validator) => {
  return async (req, res, next) => {
    try {
      if (!validator) return next();

      await validator.validateAsync
        ? validator.validateAsync(req)
        : validator(req);

      next();
    } catch (error) {
      const message = error.details?.[0]?.message || error.message || 'Validation error';
      res.status(400).json({
        success: false,
        message,
      });
    }
  };
};

