/**
 * TOOL 6: rag_retriever_tool
 * ============================
 * PURPOSE:
 *   Retrieve relevant financial knowledge using MongoDB Atlas Vector Search.
 *   This is the RAG (Retrieval Augmented Generation) component.
 *   It searches through embedded finance documents and user transaction
 *   summaries to find the most relevant context for answering questions.
 *
 * INPUT:
 *   - query: The user's question or search query
 *   - userId: Optional - to include personal transaction context
 *   - topK: Number of relevant chunks to retrieve (default: 5)
 *
 * OUTPUT:
 *   - Array of relevant document chunks with similarity scores
 *   - Combined context string ready for LLM consumption
 *
 * WHEN AGENT USES IT:
 *   Before answering any finance question - retrieves relevant knowledge
 *   to ground the AI response in accurate financial information.
 */

import mongoose from "mongoose";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

const knowledgeVectorSchema = new mongoose.Schema({
  content: { type: String, required: true },
  embedding: { type: [Number], required: true },
  metadata: {
    source: { type: String },
    type: { type: String },
    userId: { type: String },
    chunkIndex: { type: Number },
    totalChunks: { type: Number },
  },
  createdAt: { type: Date, default: Date.now },
});

const KnowledgeVector =
  mongoose.models.KnowledgeVector ||
  mongoose.model("KnowledgeVector", knowledgeVectorSchema, "knowledge_vectors");

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

/**
 * Generate embedding for a text using Gemini text-embedding-004
 * Produces 768-dimension vectors
 */
async function generateEmbedding(text) {
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    modelName: "text-embedding-004", 
  });

  const embedding = await embeddings.embedQuery(text);
  return embedding;
}

/**
 * Perform vector similarity search using MongoDB Atlas Vector Search
 * This uses the $vectorSearch aggregation pipeline stage
 *
 * IMPORTANT: You must create a Vector Search index in MongoDB Atlas:
 * Index name: "vector_index"
 * Field: "embedding"
 * Dimensions: 768 (for Gemini text-embedding-004)
 * Similarity: "cosine"
 */
async function vectorSearch(queryEmbedding, topK, userId) {
  
  const pipeline = [
    {
      $vectorSearch: {
        index: "vector_index",           
        path: "embedding",               
        queryVector: queryEmbedding,     
        numCandidates: topK * 10,        
        limit: topK,                     
        
        filter: userId
          ? {
              $or: [
                { "metadata.userId": userId },
                { "metadata.type": "finance_doc" },
              ],
            }
          : { "metadata.type": "finance_doc" },
      },
    },
    {
      
      $project: {
        content: 1,
        metadata: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ];

  const results = await KnowledgeVector.aggregate(pipeline);
  return results;
}

/**
 * Fallback: Simple text search if vector search index not set up yet
 */
async function textSearchFallback(query, topK, userId) {
  const keywords = query.toLowerCase().split(" ").filter((w) => w.length > 3);

  const filter = {
    $or: keywords.map((keyword) => ({
      content: { $regex: keyword, $options: "i" },
    })),
  };

  if (userId) {
    filter.$and = [
      {
        $or: [
          { "metadata.userId": userId },
          { "metadata.type": "finance_doc" },
        ],
      },
    ];
  }

  const results = await KnowledgeVector.find(filter).limit(topK);

  return results.map((r) => ({
    content: r.content,
    metadata: r.metadata,
    score: 0.5, 
  }));
}

/**
 * Main tool function
 */
export async function ragRetrieverTool({ query, userId, topK = 5 }) {
  try {
    await connectDB();

    const docCount = await KnowledgeVector.countDocuments();

    if (docCount === 0) {
      return {
        success: false,
        error: "Knowledge base is empty. Please run the document ingestion script first.",
        context: "",
        chunks: [],
      };
    }

    let retrievedChunks = [];

    try {
      
      const queryEmbedding = await generateEmbedding(query);
      retrievedChunks = await vectorSearch(queryEmbedding, topK, userId);
    } catch (vectorError) {
      
      console.error("Vector search failed, using text fallback:", vectorError.message);
      retrievedChunks = await textSearchFallback(query, topK, userId);
    }

    if (!retrievedChunks || retrievedChunks.length === 0) {
      return {
        success: true,
        message: "No relevant documents found for this query.",
        context: "",
        chunks: [],
      };
    }

    const formattedChunks = retrievedChunks.map((chunk, index) => ({
      rank: index + 1,
      content: chunk.content,
      source: chunk.metadata?.source || "Unknown",
      type: chunk.metadata?.type || "Unknown",
      similarityScore: Math.round((chunk.score || 0) * 100) / 100,
    }));

    const context = formattedChunks
      .map(
        (chunk) =>
          `[Source: ${chunk.source}]\n${chunk.content}`
      )
      .join("\n\n---\n\n");

    return {
      success: true,
      query,
      totalChunksFound: formattedChunks.length,
      chunks: formattedChunks,
      context, 
      sources: [...new Set(formattedChunks.map((c) => c.source))],
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      context: "",
      chunks: [],
    };
  }
}
