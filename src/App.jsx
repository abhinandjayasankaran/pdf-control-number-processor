import React, { useState, useEffect } from 'react'
import './App.css'

// Electron IPC renderer - only available in Electron environment
const ipcRenderer = window.electron?.ipcRenderer || {
  invoke: () => Promise.resolve([]),
  on: () => {},
  removeAllListeners: () => {}
}

function App() {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [outputDir, setOutputDir] = useState('')
  const [processingResults, setProcessingResults] = useState([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [isSplitting, setIsSplitting] = useState(false)
  const [progressMessage, setProgressMessage] = useState('')
  const [currentStep, setCurrentStep] = useState('select') // select, review, process, results, split, complete

  useEffect(() => {
    // Listen for processing progress
    const handleProcessingProgress = (event, progress) => {
      setProgressMessage(`File ${progress.fileIndex + 1}/${progress.totalFiles}: ${progress.message}`)
    }

    // Listen for splitting progress
    const handleSplittingProgress = (event, progress) => {
      setProgressMessage(progress)
    }

    ipcRenderer.on('processing-progress', handleProcessingProgress)
    ipcRenderer.on('splitting-progress', handleSplittingProgress)

    return () => {
      ipcRenderer.removeAllListeners('processing-progress')
      ipcRenderer.removeAllListeners('splitting-progress')
    }
  }, [])

  const selectFiles = async () => {
    try {
      const filePaths = await ipcRenderer.invoke('select-pdf-files')
      if (filePaths && filePaths.length > 0) {
        setSelectedFiles(filePaths)
        setCurrentStep('review')
      }
    } catch (error) {
      console.error('Error selecting files:', error)
      alert('Error selecting files: ' + error.message)
    }
  }

  const selectOutputDirectory = async () => {
    try {
      const dirPath = await ipcRenderer.invoke('select-output-directory')
      if (dirPath) {
        setOutputDir(dirPath)
      }
    } catch (error) {
      console.error('Error selecting output directory:', error)
      alert('Error selecting output directory: ' + error.message)
    }
  }

  const startProcessing = async () => {
    setIsProcessing(true)
    setCurrentStep('process')
    setProgressMessage('Initializing PDF processing...')
    
    try {
      const results = await ipcRenderer.invoke('process-pdfs', selectedFiles)
      setProcessingResults(results)
      setCurrentStep('results')
    } catch (error) {
      console.error('Error processing PDFs:', error)
      alert('Error processing PDFs: ' + error.message)
      setCurrentStep('review')
    } finally {
      setIsProcessing(false)
      setProgressMessage('')
    }
  }

  const splitAndSave = async () => {
    if (!outputDir) {
      alert('Please select an output directory first.')
      return
    }

    setIsSplitting(true)
    setCurrentStep('split')
    setProgressMessage('Preparing to split and save PDFs...')

    try {
      const result = await ipcRenderer.invoke('split-and-save', {
        fileResults: processingResults,
        outputDir
      })

      if (result.success) {
        setCurrentStep('complete')
      } else {
        alert('Error splitting PDFs: ' + result.error)
        setCurrentStep('results')
      }
    } catch (error) {
      console.error('Error splitting PDFs:', error)
      alert('Error splitting PDFs: ' + error.message)
      setCurrentStep('results')
    } finally {
      setIsSplitting(false)
      setProgressMessage('')
    }
  }

  const resetApp = () => {
    setSelectedFiles([])
    setOutputDir('')
    setProcessingResults([])
    setCurrentStep('select')
    setProgressMessage('')
  }

  const getControlNumberStats = () => {
    if (!processingResults.length) return { total: 0, found: 0, unique: 0 }
    
    let total = 0
    let found = 0
    const uniqueNumbers = new Set()
    
    processingResults.forEach(fileResult => {
      if (fileResult.results) {
        fileResult.results.forEach(pageResult => {
          total++
          if (pageResult.controlNumber) {
            found++
            uniqueNumbers.add(pageResult.controlNumber)
          }
        })
      }
    })
    
    return { total, found, unique: uniqueNumbers.size }
  }

  return (
    <div className="App">
      <header className="App-header">
        <h1>PDF Control Number Processor</h1>
        <p>Extract control numbers from PDFs and split them into separate files</p>
      </header>

      <main className="App-main">
        {/* Step 1: File Upload */}
        {currentStep === 'select' && (
          <div className="step-container">
            <h2>📄 Upload PDF Files</h2>
            <p>Select one or more PDF files containing control numbers that you want to process.</p>
            
            <div className="upload-area">
              <div className="upload-icon">📁</div>
              <button onClick={selectFiles} className="primary-button large-button">
                Choose PDF Files
              </button>
              <p className="upload-hint">Select multiple files to process them together</p>
            </div>
          </div>
        )}

        {/* Step 2: Review Selected Files */}
        {currentStep === 'review' && (
          <div className="step-container">
            <h2>📋 Review Selected Files</h2>
            <p>Review your selected files and configure processing options.</p>
            
            <div className="file-summary">
              <h3>Selected Files ({selectedFiles.length})</h3>
              <div className="file-grid">
                {selectedFiles.map((file, index) => (
                  <div key={index} className="file-card">
                    <div className="file-icon">📄</div>
                    <div className="file-info">
                      <div className="file-name">{file.split('/').pop()}</div>
                      <div className="file-path">{file}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="action-section">
              <h3>Ready to Process</h3>
              <p>The app will extract control numbers from each page using OCR technology.</p>
              
              <div className="action-buttons">
                <button onClick={() => setCurrentStep('select')} className="secondary-button">
                  ← Back to Upload
                </button>
                <button onClick={startProcessing} className="primary-button">
                  🚀 Start Processing
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Processing */}
        {currentStep === 'process' && (
          <div className="step-container">
            <h2>⚙️ Processing PDFs...</h2>
            <div className="progress-section">
              <div className="progress-animation">
                <div className="spinner large-spinner"></div>
              </div>
              <div className="progress-details">
                <h3>Current Task</h3>
                <p className="progress-message">{progressMessage}</p>
              </div>
            </div>
            
            <div className="process-steps">
              <div className="process-step active">
                <span className="step-icon">📄</span>
                <span>Converting PDF pages to images</span>
              </div>
              <div className="process-step active">
                <span className="step-icon">🔍</span>
                <span>Running OCR text recognition</span>
              </div>
              <div className="process-step active">
                <span className="step-icon">🔢</span>
                <span>Extracting control numbers</span>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Results */}
        {currentStep === 'results' && (
          <div className="step-container">
            <h2>📊 Processing Results</h2>
            
            <div className="results-summary">
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-number">{getControlNumberStats().total}</div>
                  <div className="stat-label">Total Pages</div>
                </div>
                <div className="stat-card success">
                  <div className="stat-number">{getControlNumberStats().found}</div>
                  <div className="stat-label">Control Numbers Found</div>
                </div>
                <div className="stat-card info">
                  <div className="stat-number">{getControlNumberStats().unique}</div>
                  <div className="stat-label">Unique Numbers</div>
                </div>
              </div>
            </div>

            <div className="output-selection">
              <h3>📁 Output Directory</h3>
              <div className="output-dir-container">
                <span className="output-dir">{outputDir || 'No directory selected'}</span>
                <button onClick={selectOutputDirectory} className="secondary-button">
                  Browse
                </button>
              </div>
            </div>

            <div className="results-container">
              {processingResults.map((fileResult, fileIndex) => (
                <div key={fileIndex} className="file-result">
                  <h3>
                    <span className="file-icon">📄</span>
                    {fileResult.fileName}
                  </h3>
                  {fileResult.error ? (
                    <div className="error">
                      <span className="error-icon">❌</span>
                      Error: {fileResult.error}
                    </div>
                  ) : (
                    <div className="pages-grid">
                      {fileResult.results.map((pageResult, pageIndex) => (
                        <div key={pageIndex} className={`page-card ${pageResult.controlNumber ? 'found' : 'not-found'}`}>
                          <div className="page-header">
                            <span className="page-number">Page {pageResult.pageNumber}</span>
                            <span className={`control-badge ${pageResult.controlNumber ? 'success' : 'warning'}`}>
                              {pageResult.controlNumber ? (
                                <>
                                  <span className="badge-icon">✅</span>
                                  {pageResult.controlNumber}
                                </>
                              ) : (
                                <>
                                  <span className="badge-icon">❓</span>
                                  No number found
                                </>
                              )}
                            </span>
                          </div>
                          {pageResult.error && (
                            <div className="page-error">❌ {pageResult.error}</div>
                          )}
                          {pageResult.extractedText && (
                            <details className="extracted-text">
                              <summary>View extracted text</summary>
                              <pre>{pageResult.extractedText}</pre>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="action-buttons">
              <button onClick={resetApp} className="secondary-button">
                🔄 Start Over
              </button>
              <button 
                onClick={splitAndSave} 
                className="primary-button"
                disabled={!outputDir || getControlNumberStats().found === 0}
              >
                📁 Split & Save PDFs
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Splitting */}
        {currentStep === 'split' && (
          <div className="step-container">
            <h2>✂️ Splitting and Saving PDFs...</h2>
            <div className="progress-section">
              <div className="progress-animation">
                <div className="spinner large-spinner"></div>
              </div>
              <div className="progress-details">
                <h3>Current Task</h3>
                <p className="progress-message">{progressMessage}</p>
              </div>
            </div>
            
            <div className="split-info">
              <p>Creating separate PDF files for each control number...</p>
              <div className="split-preview">
                {getControlNumberStats().unique > 0 && (
                  <div className="split-stats">
                    <span className="split-icon">📄</span>
                    <span>Creating {getControlNumberStats().unique} separate PDF files</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Complete */}
        {currentStep === 'complete' && (
          <div className="step-container success-container">
            <div className="success-animation">
              <div className="success-icon">🎉</div>
            </div>
            <h2>✅ Processing Complete!</h2>
            
            <div className="completion-summary">
              <p>Your PDFs have been successfully processed and saved!</p>
              
              <div className="completion-stats">
                <div className="completion-detail">
                  <span className="detail-icon">📁</span>
                  <span><strong>Saved to:</strong> {outputDir}</span>
                </div>
                <div className="completion-detail">
                  <span className="detail-icon">📄</span>
                  <span><strong>Files created:</strong> {getControlNumberStats().unique} PDF files</span>
                </div>
                <div className="completion-detail">
                  <span className="detail-icon">🔢</span>
                  <span><strong>Pages processed:</strong> {getControlNumberStats().total} pages</span>
                </div>
              </div>
            </div>

            <div className="final-actions">
              <button 
                onClick={() => {
                  // Request to open output directory
                  ipcRenderer.invoke('open-output-folder', outputDir)
                }} 
                className="primary-button"
              >
                📂 Open Output Folder
              </button>
              <button onClick={resetApp} className="secondary-button">
                🔄 Process More Files
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default App