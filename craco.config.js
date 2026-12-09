// Excalidraw 0.18 (the Excalidraw whiteboard renderer) ships strict ES modules that import
// 'roughjs/bin/rough' without an extension; webpack must not require fully specified paths there.
module.exports = {
  webpack: {
    configure: (config) => {
      config.module.rules.unshift({
        test: /\.m?js$/,
        include: /node_modules[\\/]@excalidraw[\\/]/,
        resolve: { fullySpecified: false },
      });
      return config;
    },
  },
};
