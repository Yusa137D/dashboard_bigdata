import { NextResponse } from "next/server";
import { MongoClient } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
};

async function getMongoClient(): Promise<MongoClient> {
    const uri =
        process.env.MONGODB_URI ||
        (process.env.NODE_ENV === "development"
            ? "mongodb://localhost:27017"
            : undefined);

    if (!uri) {
        throw new Error("MONGODB_URI environment variable is not set");
    }

    if (!globalForMongo._mongoClientPromise) {
        const client = new MongoClient(uri);
        globalForMongo._mongoClientPromise = client.connect().catch((err) => {
            globalForMongo._mongoClientPromise = undefined;
            throw err;
        });
    }

    return globalForMongo._mongoClientPromise;
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    try {
        const client = await getMongoClient();
        const db = client.db("bigdata_myfitnesspal");
        const collection = db.collection("user_summary_view");

        // 1. Query O(1) untuk spesifik 1 user berdasarkan index user_id
        if (userId) {
            const startTime = performance.now();
            const userDoc = await collection.findOne({ user_id: userId });
            const endTime = performance.now();

            return NextResponse.json({
                data: userDoc,
                executionTimeMs: (endTime - startTime).toFixed(3),
            });
        }

        // 2. Query Overview Populasi & 10 Sampel Dokumen
        const startTime = performance.now();
        const totalUsers = await collection.countDocuments();
        const sampleUsers = await collection.find({}).limit(10).toArray();

        const statsAgg = await collection
            .aggregate([
                {
                    $group: {
                        _id: null,
                        avgKalori: { $avg: "$summary_nutrisi.avg_kalori" },
                        avgKarbo: { $avg: "$summary_nutrisi.avg_karbo_gram" },
                        avgLemak: { $avg: "$summary_nutrisi.avg_lemak_gram" },
                        avgProtein: { $avg: "$summary_nutrisi.avg_protein_gram" },
                        totalHari: { $sum: "$total_hari_dicatat" },
                    },
                },
            ])
            .toArray();
        const endTime = performance.now();

        return NextResponse.json({
            stats: statsAgg[0] || {},
            totalUsers,
            sampleUsers,
            executionTimeMs: (endTime - startTime).toFixed(3),
        });
    } catch (error) {
        console.error("MongoDB Error:", error);
        return NextResponse.json(
            { error: "Gagal terhubung ke MongoDB" },
            { status: 500 }
        );
    }
}