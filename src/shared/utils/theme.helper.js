/**
 * Theme Helper Utilities
 * Centralized functions for theme-related calculations
 */

/**
 * Calculate current theme name and mode from user's themeCustomizations or fallback to themeKey
 * @param {Object} user - User object with themeCustomizations and/or themeKey
 * @returns {Object} { currentThemeName, currentThemeMode }
 */
export function getUserCurrentTheme(user) {
  let currentThemeName = 'teal'; // default
  let currentThemeMode = 'dark'; // default

  if (user?.themeCustomizations?.themeName) {
    currentThemeName = user.themeCustomizations.themeName;
    currentThemeMode = user.themeCustomizations.mode || 'dark';
  } else if (user?.themeKey) {
    // Map old themeKey to new theme names if needed
    const themeKeyMap = {
      'blue': 'teal',
      'green': 'forest',
      'orange': 'orange',
      'purple': 'purple',
      'cyan': 'teal',
    };
    currentThemeName = themeKeyMap[user.themeKey] || 'teal';
  }

  return { currentThemeName, currentThemeMode };
}
