/**
 * Document Ingestion Script
 * ===========================
 * Run this ONCE to embed finance documents into MongoDB Atlas Vector Search.
 *
 * What it does:
 * 1. Reads all .txt files from data/docs/
 * 2. Splits them into chunks
 * 3. Generates embeddings using Gemini text-embedding-004
 * 4. Stores embeddings in MongoDB "knowledge_vectors" collection
 *
 * Run with: npm run ingest
 * (from the backend/ directory)
 */

import mongoose from "mongoose";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Knowledge vector schema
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

/**
 * Split text into overlapping chunks for better retrieval
 */
async function splitIntoChunks(text) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,       // ~800 characters per chunk
    chunkOverlap: 100,    // 100 char overlap between chunks for context continuity
    separators: ["\n\n", "\n", ". ", " "],
  });

  return splitter.splitText(text);
}

/**
 * Generate embeddings for an array of texts using Gemini text-embedding-004
 * Produces 768-dimension vectors — free tier friendly
 */
async function generateEmbeddings(texts) {
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    modelName: "text-embedding-004", // 768 dimensions
  });

  // Process in batches of 5 to stay within Gemini free-tier rate limits
  const batchSize = 5;
  const allEmbeddings = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const batchEmbeddings = await embeddings.embedDocuments(batch);
    allEmbeddings.push(...batchEmbeddings);
    console.log(`  Embedded ${Math.min(i + batchSize, texts.length)}/${texts.length} chunks...`);

    // Delay between batches to respect Gemini rate limits (60 req/min free tier)
    if (i + batchSize < texts.length) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  return allEmbeddings;
}

/**
 * Ingest a single document file
 */
async function ingestDocument(filePath, fileName) {
  console.log(`\n📄 Processing: ${fileName}`);

  const text = fs.readFileSync(filePath, "utf-8");
  const chunks = await splitIntoChunks(text);

  console.log(`  Split into ${chunks.length} chunks`);

  const embeddings = await generateEmbeddings(chunks);

  // Build documents to insert
  const documents = chunks.map((chunk, index) => ({
    content: chunk,
    embedding: embeddings[index],
    metadata: {
      source: fileName,
      type: "finance_doc",
      chunkIndex: index,
      totalChunks: chunks.length,
    },
  }));

  // Delete existing docs for this source
  await KnowledgeVector.deleteMany({ "metadata.source": fileName });

  // Insert new embeddings
  await KnowledgeVector.insertMany(documents);

  console.log(`  ✅ Stored ${documents.length} vectors for ${fileName}`);
  return documents.length;
}

/**
 * Main ingestion function
 */
async function main() {
  console.log("🚀 Starting document ingestion...\n");

  // Connect to MongoDB
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ Connected to MongoDB Atlas");

  // Find all .txt files in data/docs/
  const docsDir = path.join(__dirname, "../../data/docs");

  if (!fs.existsSync(docsDir)) {
    console.error("❌ data/docs/ directory not found");
    process.exit(1);
  }

  const files = fs.readdirSync(docsDir).filter((f) => f.endsWith(".txt"));

  if (files.length === 0) {
    console.error("❌ No .txt files found in data/docs/");
    process.exit(1);
  }

  console.log(`Found ${files.length} documents to ingest: ${files.join(", ")}`);

  let totalVectors = 0;

  for (const file of files) {
    const filePath = path.join(docsDir, file);
    const count = await ingestDocument(filePath, file);
    totalVectors += count;
  }

  console.log(`\n✅ Ingestion complete!`);
  console.log(`📊 Total vectors stored: ${totalVectors}`);
  console.log(`\n⚠️  IMPORTANT: Now create a Vector Search index in MongoDB Atlas:`);
  console.log(`   Collection: knowledge_vectors`);
  console.log(`   Index name: vector_index`);
  console.log(`   Field: embedding`);
  console.log(`   Dimensions: 768  ← Gemini text-embedding-004`);
  console.log(`   Similarity: cosine`);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((error) => {
  console.error("❌ Ingestion failed:", error);
  process.exit(1);
});
