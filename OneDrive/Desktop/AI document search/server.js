const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
require('dotenv').config();

const { processDocument, getVectorStore, initVectorStore } = require('./utils/documentProcessor');
const { Ollama } = require('@langchain/ollama');
const { createRetrievalChain } = require("langchain/chains/retrieval");
const { createStuffDocumentsChain } = require("langchain/chains/combine_documents");
const { ChatPromptTemplate } = require("@langchain/core/prompts");

const app = express();
const port = process.env.PORT || 3000;

// Setup Multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize empty vector store
initVectorStore();

app.post('/api/upload', upload.single('document'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
        const result = await processDocument(req.file.buffer);
        res.json({ message: 'Document processed successfully', chunks: result.chunks });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to process document' });
    }
});

app.post('/api/query', async (req, res) => {
    const { question } = req.body;
    if (!question) {
        return res.status(400).json({ error: 'Question is required' });
    }

    try {
        const store = getVectorStore();
        if (!store) {
            return res.status(400).json({ error: 'Please upload a document first' });
        }

        const llm = new Ollama({
            model: "llama3", // Make sure this model is available in Ollama
            baseUrl: "http://localhost:11434"
        });

        const prompt = ChatPromptTemplate.fromTemplate(`Answer the following question based only on the provided context. If the context does not contain the answer, say "I don't know based on the provided document". Do not use outside knowledge.

<context>
{context}
</context>

Question: {input}`);

        const combineDocsChain = await createStuffDocumentsChain({
            llm: llm,
            prompt: prompt,
        });

        const retrievalChain = await createRetrievalChain({
            retriever: store.asRetriever(),
            combineDocsChain: combineDocsChain,
        });

        const result = await retrievalChain.invoke({
            input: question,
        });

        res.json({ answer: result.answer });
    } catch (error) {
        console.error("Query error:", error);
        res.status(500).json({ error: 'Failed to generate answer' });
    }
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
