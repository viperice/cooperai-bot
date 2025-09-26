const postgres = require('postgres');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

async function cleanDatabase() {
  try {
    console.log('🧹 Starting database cleanup...');
    
    // Connect to database
    const db = postgres(process.env.DATABASE_URL);
    
    // First, let's see what documents we have
    const documents = await db`SELECT id, title, source, created_at FROM documents ORDER BY created_at DESC`;
    console.log('\n📄 Current documents:');
    documents.forEach(doc => {
      console.log(`- ${doc.title} (${doc.source}) - ${doc.created_at}`);
    });
    
    // Delete documents that are clearly test files or not Cooper Cricket related
    const testPatterns = [
      'test',
      'francis',
      'laurie',
      'love you lord',
      'chord',
      'music',
      'couple life',
      'bcbp',
      'business meeting',
      'life sharing',
      'orbita',
      'sponsorship agreement',
      'govbiz',
      'assembly',
      'iloveyoulord',
      '437191377',
      'meet the team'
    ];
    
    let deletedCount = 0;
    
    for (const doc of documents) {
      const title = doc.title.toLowerCase();
      const isTestDoc = testPatterns.some(pattern => title.includes(pattern));
      
      if (isTestDoc) {
        console.log(`\n🗑️  Deleting: ${doc.title}`);
        
        // Delete chunks first (due to foreign key constraint)
        await db`DELETE FROM doc_chunks WHERE document_id = ${doc.id}`;
        
        // Then delete the document
        await db`DELETE FROM documents WHERE id = ${doc.id}`;
        
        deletedCount++;
      }
    }
    
    console.log(`\n✅ Cleanup complete! Deleted ${deletedCount} documents.`);
    
    // Show remaining documents
    const remainingDocs = await db`SELECT id, title, source, created_at FROM documents ORDER BY created_at DESC`;
    console.log('\n📄 Remaining documents:');
    if (remainingDocs.length === 0) {
      console.log('No documents remaining.');
    } else {
      remainingDocs.forEach(doc => {
        console.log(`- ${doc.title} (${doc.source}) - ${doc.created_at}`);
      });
    }
    
    await db.end();
    
  } catch (error) {
    console.error('❌ Error cleaning database:', error);
  } finally {
    process.exit(0);
  }
}

cleanDatabase();
