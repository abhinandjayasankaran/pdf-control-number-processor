const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script loaded'); // Debug log

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    invoke: async (channel, data) => {
      console.log('Preload: invoke called with channel:', channel); // Debug log
      // Whitelist channels for security
      const validChannels = ['select-pdf-files', 'select-output-directory', 'process-pdfs', 'split-and-save', 'open-output-folder'];
      if (validChannels.includes(channel)) {
        try {
          const result = await ipcRenderer.invoke(channel, data);
          console.log('Preload: invoke result:', result); // Debug log
          return result;
        } catch (error) {
          console.error('Preload: invoke error:', error); // Debug log
          throw error;
        }
      } else {
        console.warn('Preload: Invalid channel:', channel); // Debug log
      }
    },
    on: (channel, func) => {
      console.log('Preload: on called with channel:', channel); // Debug log
      const validChannels = ['processing-progress', 'splitting-progress'];
      if (validChannels.includes(channel)) {
        // Deliberately strip event as it includes `sender` 
        ipcRenderer.on(channel, (event, ...args) => func(event, ...args));
      }
    },
    removeAllListeners: (channel) => {
      const validChannels = ['processing-progress', 'splitting-progress'];
      if (validChannels.includes(channel)) {
        ipcRenderer.removeAllListeners(channel);
      }
    }
  }
});

console.log('Preload script completed'); // Debug log