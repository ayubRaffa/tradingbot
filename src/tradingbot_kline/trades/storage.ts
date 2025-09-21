import * as fs from 'fs';
import * as path from 'path';

// Define the path for the storage file

// Function to add an object to the array stored in the JSON file
export const addObjectToFile = async (key: string, newObject: any) => {
  try {
    const filePath = path.join(__dirname, `json/${key}.json`);

    // Step 1: Read the existing file (or create an empty array if it doesn't exist)
    let data = [];

    if (fs.existsSync(filePath)) {
      // If the file exists, read its contents
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      data = JSON.parse(fileContent);
    }

    // Step 2: Add the new object to the array
    data.push(newObject);

    // Step 3: Write the updated array back to the file
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));

    console.log('Object added successfully!');
  } catch (error) {
    console.error('Error adding object to file:', error);
  }
};
