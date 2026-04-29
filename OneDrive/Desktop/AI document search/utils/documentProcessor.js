const pdfParse = require('pdf-parse');
const { RecursiveCharacterTextSplitter } = require('@langchain/textsplitters');
const { MemoryVectorStore } = require('langchain/vectorstores/memory');
const { OllamaEmbeddings } = require('@langchain/ollama');

// In-memory vector store instance to retain data across requests
let vectorStore = null;

const initVectorStore = () => {
    if (!vectorStore) {
        // We use Ollama Embeddings (nomic-embed-text is highly recommended, but we can default to llama3 or let user specify)
        vectorStore = new MemoryVectorStore(new OllamaEmbeddings({
            model: "llama3", 
            baseUrl: "http://localhost:11434"
        }));
    }
    return vectorStore;
};

const processDocument = async (buffer) => {
    try {
        // Parse PDF
        const data = await pdfParse(buffer);
        const text = data.text;

        // Split text
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: 1000,
            chunkOverlap: 200,
        });
        const docs = await splitter.createDocuments([text]);

        // Initialize and add to Vector Store
        const store = initVectorStore();
        await store.addDocuments(docs);
        
        return { success: true, chunks: docs.length };
    } catch (error) {
        console.error("Error processing document:", error);
        throw error;
    }
};

const getVectorStore = () => {
    return vectorStore;
};

module.exports = {
    processDocument,
    getVectorStore,
    initVectorStore
};
