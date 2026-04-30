export const routeNotFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    availableEndpoints: {
      portfolio: '/api/portfolio',
      widget: '/api/widget',
      management: '/api/management',
    }
  });
};