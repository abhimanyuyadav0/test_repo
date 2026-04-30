/**
 * Theme Constants
 * Centralized theme definitions that can be dynamically updated
 * Supports custom color codes for future user-defined themes
 */

// Note: createColorScale function removed - not currently used
// If needed in the future, use a proper color manipulation library

/**
 * Pre-defined themes
 * Each theme has light and dark mode variants
 */
export const THEMES = {
  default: {
    name: 'default',
    displayName: 'Cyber Neon',
    light: {
      primary: '#00a693',
      secondary: '#5a1f8f',
      accent: '#b81d5f',
      backgroundBase: '#f5f5f7',
      backgroundSurface: 'rgba(255, 255, 255, 0.9)',
      textPrimary: '#0a0a0f',
      textSecondary: '#4a4a5c',
    },
    dark: {
      primary: '#00f5d4',
      secondary: '#7b2cbf',
      accent: '#f72585',
      backgroundBase: '#0a0a0f',
      backgroundSurface: 'rgba(15, 15, 25, 0.8)',
      textPrimary: '#ffffff',
      textSecondary: '#b4b4c7',
    },
  },
  ocean: {
    name: 'ocean',
    displayName: 'Ocean Blue',
    light: {
      primary: '#0099cc',
      secondary: '#004db3',
      accent: '#00cc99',
      backgroundBase: '#f0f5fa',
      backgroundSurface: 'rgba(255, 255, 255, 0.9)',
      textPrimary: '#0a0f1a',
      textSecondary: '#4a5c70',
    },
    dark: {
      primary: '#00d4ff',
      secondary: '#0066ff',
      accent: '#00ffcc',
      backgroundBase: '#0a0f1a',
      backgroundSurface: 'rgba(15, 20, 35, 0.8)',
      textPrimary: '#ffffff',
      textSecondary: '#b4c7e0',
    },
  },
  sunset: {
    name: 'sunset',
    displayName: 'Sunset',
    light: {
      primary: '#cc5529',
      secondary: '#c67518',
      accent: '#cca832',
      backgroundBase: '#faf5f0',
      backgroundSurface: 'rgba(255, 255, 255, 0.9)',
      textPrimary: '#1a0f0a',
      textSecondary: '#806b5a',
    },
    dark: {
      primary: '#ff6b35',
      secondary: '#f7931e',
      accent: '#ffd23f',
      backgroundBase: '#1a0f0a',
      backgroundSurface: 'rgba(35, 20, 15, 0.8)',
      textPrimary: '#ffffff',
      textSecondary: '#e0c7b4',
    },
  },
  forest: {
    name: 'forest',
    displayName: 'Forest Green',
    light: {
      primary: '#20ba70',
      secondary: '#00a669',
      accent: '#62cc00',
      backgroundBase: '#f0faf5',
      backgroundSurface: 'rgba(255, 255, 255, 0.9)',
      textPrimary: '#0a1a0f',
      textSecondary: '#4a6b5a',
    },
    dark: {
      primary: '#28e98c',
      secondary: '#00d084',
      accent: '#7bff00',
      backgroundBase: '#0a1a0f',
      backgroundSurface: 'rgba(15, 35, 20, 0.8)',
      textPrimary: '#ffffff',
      textSecondary: '#b4e0c7',
    },
  },
  teal: {
    name: 'teal',
    displayName: 'Deep Teal',
    light: {
      primary: '#00a693',
      secondary: '#008573',
      accent: '#00ccb8',
      backgroundBase: '#e8f5f3',
      backgroundSurface: 'rgba(255, 255, 255, 0.9)',
      textPrimary: '#112323',
      textSecondary: '#4a6b66',
    },
    dark: {
      primary: '#00d9c4',
      secondary: '#00a693',
      accent: '#00f5e6',
      backgroundBase: '#112323',
      backgroundSurface: 'rgba(17, 35, 35, 0.9)',
      textPrimary: '#ffffff',
      textSecondary: '#b4d9d4',
    },
  },
  orange: {
    name: 'orange',
    displayName: 'Orange Fire',
    light: {
      primary: '#c62801',
      secondary: '#cc5500',
      accent: '#cc8400',
      backgroundBase: '#faf5f0',
      backgroundSurface: 'rgba(255, 255, 255, 0.9)',
      textPrimary: '#1a0f0a',
      textSecondary: '#806b5a',
    },
    dark: {
      primary: '#f83201',
      secondary: '#ff6b00',
      accent: '#ffa500',
      backgroundBase: '#1a0f0a',
      backgroundSurface: 'rgba(35, 20, 15, 0.8)',
      textPrimary: '#ffffff',
      textSecondary: '#e0c7b4',
    },
  },
};

/**
 * Get theme by name
 * @param {string} themeName - Name of the theme
 * @returns {Object|null} Theme object or null if not found
 */
export function getTheme(themeName) {
  return THEMES[themeName] || THEMES.default;
}

/**
 * Get all available themes
 * @returns {Array} Array of theme objects
 */
export function getAllThemes() {
  return Object.values(THEMES);
}

/**
 * Create custom theme from color codes
 * @param {Object} colors - Color configuration
 * @param {string} colors.primary - Primary color hex code
 * @param {string} colors.secondary - Secondary color hex code
 * @param {string} colors.accent - Accent color hex code
 * @param {string} colors.backgroundBase - Background base color
 * @param {string} colors.backgroundSurface - Background surface color
 * @param {string} colors.textPrimary - Primary text color
 * @param {string} colors.textSecondary - Secondary text color
 * @param {string} mode - 'light' or 'dark'
 * @returns {Object} Custom theme object
 */
export function createCustomTheme(colors, mode = 'light') {
  return {
    name: 'custom',
    displayName: 'Custom Theme',
    [mode]: {
      primary: colors.primary || THEMES.default[mode].primary,
      secondary: colors.secondary || THEMES.default[mode].secondary,
      accent: colors.accent || THEMES.default[mode].accent,
      backgroundBase: colors.backgroundBase || THEMES.default[mode].backgroundBase,
      backgroundSurface: colors.backgroundSurface || THEMES.default[mode].backgroundSurface,
      textPrimary: colors.textPrimary || THEMES.default[mode].textPrimary,
      textSecondary: colors.textSecondary || THEMES.default[mode].textSecondary,
    },
  };
}

/**
 * Validate theme name
 * @param {string} themeName - Theme name to validate
 * @returns {boolean} True if valid
 */
export function isValidThemeName(themeName) {
  return themeName && THEMES.hasOwnProperty(themeName);
}

/**
 * Available theme names
 */
export const THEME_NAMES = Object.keys(THEMES);
