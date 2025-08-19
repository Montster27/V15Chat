// Test script for text wrapping functionality
// To be run in browser console

async function testTextWrapping() {
  console.log('📝 Testing Text Wrapping Functionality...\n');
  
  try {
    // Import the text utils
    const { wrapText } = await import('./utils/textUtils.js');
    
    // Test cases
    const testCases = [
      {
        name: 'Short text',
        text: 'Hello world',
        options: { maxWidth: 200, maxHeight: 60, fontSize: 13 }
      },
      {
        name: 'Long text that should wrap',
        text: 'This is a very long piece of text that should definitely wrap to multiple lines when displayed in a storylet node',
        options: { maxWidth: 200, maxHeight: 60, fontSize: 13 }
      },
      {
        name: 'Very long text that should truncate',
        text: 'This is an extremely long piece of text that not only wraps to multiple lines but also exceeds the maximum height available in the storylet node and therefore should be truncated with ellipsis to indicate there is more content',
        options: { maxWidth: 200, maxHeight: 50, fontSize: 13 }
      },
      {
        name: 'Single very long word',
        text: 'Supercalifragilisticexpialidocious',
        options: { maxWidth: 200, maxHeight: 40, fontSize: 13 }
      },
      {
        name: 'Empty text',
        text: '',
        options: { maxWidth: 200, maxHeight: 60, fontSize: 13 }
      }
    ];
    
    console.log('🧪 Running text wrapping tests...\n');
    
    testCases.forEach((testCase, index) => {
      console.log(`Test ${index + 1}: ${testCase.name}`);
      console.log(`Input: "${testCase.text}"`);
      
      const result = wrapText(testCase.text, testCase.options);
      
      console.log(`Lines: ${result.lines.length}`);
      result.lines.forEach((line, i) => {
        console.log(`  ${i + 1}: "${line}"`);
      });
      console.log(`Truncated: ${result.truncated}`);
      console.log('---');
    });
    
    console.log('✅ Text wrapping tests completed!');
    console.log('\n📋 To test visually:');
    console.log('1. Create storylets with varying text lengths');
    console.log('2. Check that text wraps properly within storylet nodes');
    console.log('3. Verify ellipsis appears for long text');
    console.log('4. Ensure text doesn\'t overflow the storylet boxes');
    
  } catch (error) {
    console.error('❌ Text wrapping test failed:', error);
  }
}

// Make function available globally
globalThis.testTextWrapping = testTextWrapping;

console.log('📝 Text wrapping test loaded. Run: testTextWrapping()');