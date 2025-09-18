# Automatic Clue Flow Connection

## Visual Flow Diagram

When you create an interactive clue, the system now automatically creates and connects all components:

### For Basic Clues (without minigame):
```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ Parent Storylet │     │  Clue Choice    │     │ Success Story   │
│                 │────▶│ "Investigate:   │────▶│ "Clue Found!"   │
│                 │     │  Ancient Map"   │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

### For Interactive Clues (with minigame):
```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ Parent Storylet │     │  Clue Choice    │     │  Challenge      │
│                 │────▶│ "Investigate:   │────▶│  Storylet       │
│                 │     │  Ancient Map"   │     │  (minigame)     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                                                          │
                                    ┌─────────────────────┴──────────────────┐
                                    ▼                                        ▼
                        ┌─────────────────┐                      ┌─────────────────┐
                        │ Success Story   │                      │ Failure Story   │
                        │ "You solved     │                      │ "Too difficult" │
                        │  the puzzle!"   │                      │                 │
                        └─────────────────┘                      └─────────────────┘
```

## What Gets Created Automatically

1. **A Clue Choice** is added to the parent storylet
   - Type: "Clue" 
   - Text: "Investigate: [Your Clue Title]"
   - Links to: Challenge storylet (if minigame) or Success storylet (if basic)

2. **For Minigame Clues**:
   - **Challenge Storylet** - Contains the minigame
   - **Success Storylet** - Player wins the minigame
   - **Failure Storylet** - Player loses the minigame

3. **For Basic Clues**:
   - **Success Storylet** - Clue is discovered
   - **Failure Storylet** - Optional fallback

## Example Code Flow

```typescript
// When you create an interactive clue:
await createInteractiveFlow({
  title: "Ancient Map Fragment",
  arcId: currentArcId,
  parentStoryletId: "story-123",  // This storylet gets the choice
  interactionType: 'minigame',
  templateId: 'memory-challenge',
  difficulty: 'medium'
});

// This automatically:
// 1. Creates the clue
// 2. Adds a choice to storylet "story-123" 
// 3. Creates the challenge storylet with minigame
// 4. Creates success/failure outcomes
// 5. Links everything together
```

## Benefits

- **No Manual Linking**: Everything connects automatically
- **Consistent Flow**: Same pattern every time
- **Visual Clarity**: Easy to understand the flow
- **Time Saving**: From 10+ manual steps to 1 automated action