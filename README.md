# Bidirectional Rich Text Sync Across Iframes

This project implements a real-time, bidirectional rich text editor sync system using HTML5, CSS, and Vanilla JavaScript. It features two editor panels embedded in independent iframes, communicating via postMessage through a main host window.

## Architecture Overview

The system is split into two layers:
1. **Host Page (Broker)**: Listens for update events from either iframe, flashes a synchronization badge, updates the event log, and relays the payload to the opposite iframe.
2. **Editor Panels (Clients)**: Standardize formatting actions (Bold, Italic, Strikethrough) and capture manual keyboard typing. They serialize their DOM content to HTML, push the content to the host, and handle incoming sync payloads while ensuring updates do not cause infinite event loops.

## Features

### Core Synchronization
* **Bidirectional Sync**: Real-time rendering updates trigger synchronization instantly between Editor A and Editor B in both directions.
* **Infinite Loop Prevention**: Employs an internal flag to block outbound posts while applying incoming synchronization payloads.
* **Origin Validation**: Screens incoming messages to verify they originate from the same location before processing.

### Bonus Challenges Met
* **Real-time Keystroke Sync**: Synchronizes character insertions, deletions, and line breaks instantly as you type.
* **Cursor Position Preservation**: Custom offset-calculation logic measures the selection distance inside a text-node tree (via TreeWalker). This offset is restored post-sync, preventing the cursor from resetting to the start of the editor.
* **Cross-Frame Undo/Redo Sync**: Maintains a manual undo and redo command stack inside the editor script. Pressing Control-Z or Control-Y within one editor updates the content state and synchronizes the operation across both editors.
* **Live Action Log**: Displays a scrollable, timestamped record of postMessage traffic (including event path, action tags, and HTML payloads) directly in the parent interface.

## Project Structure

* **index.html**: Parent window container containing the iframe layout grid, live action log panels, and clean header indicators.
* **editor.html**: Iframe template containing the rich-text editing canvas and formatting toolbar.
* **host.js**: Message Broker script controlling parent-level relay coordination and append mechanisms for the action log.
* **editor.js**: Application script handling selection offsets, selection-state button triggers, keydown commands, custom undo/redo stacks, and window communication.
* **styles.css**: Single consolidated stylesheet containing variables, layouts, and typography for both the parent body and the iframe editor canvases.

## Installation and Execution

1. Clone or download this project directory.
2. Open the project directory in VS Code and run it using the Live Server extension.
3. Open the application in your browser (usually starts at http://127.0.5.1:5500 or similar).
4. Type or format text in either editor and observe the instant updates and action log entries.
