# Accessibility Test Checklist for MMV Interactive Fiction Player

## Overview

This comprehensive checklist ensures the MMV Player meets WCAG 2.1 AA standards and provides an inclusive experience for all users, including those with disabilities.

## Automated Testing

### Tools Required
- **axe-core**: Integrated into the app via `/accessibility` screen
- **WAVE Web Accessibility Evaluator**: Browser extension
- **Lighthouse**: Built into Chrome DevTools
- **Pa11y**: Command-line accessibility tester

### Running Automated Tests

1. **Built-in axe-core Testing**:
   - Navigate to `/accessibility` in the app
   - Click "Run Tests" button
   - Review results by category and severity
   - Export report for documentation

2. **External Tool Validation**:
   ```bash
   # Install Pa11y globally
   npm install -g pa11y
   
   # Test main screens
   pa11y http://localhost:5173/
   pa11y http://localhost:5173/settings
   pa11y http://localhost:5173/play
   pa11y http://localhost:5173/accessibility
   ```

## Manual Testing Checklist

### ✅ Keyboard Navigation

#### Basic Navigation
- [ ] **Tab Navigation**: All interactive elements can be reached with Tab key
- [ ] **Tab Order**: Tab order follows logical visual layout
- [ ] **Reverse Tab**: Shift+Tab navigates backwards correctly
- [ ] **Skip Links**: Skip to main content link appears on first Tab press
- [ ] **Focus Visible**: Clear focus indicators on all interactive elements

#### Specific Controls
- [ ] **Buttons**: Enter and Space keys activate all buttons
- [ ] **Links**: Enter key activates links
- [ ] **Form Controls**: 
  - Tab moves between form fields
  - Arrow keys work in radio groups and select boxes
  - Space toggles checkboxes and switches
- [ ] **Modal Dialogs**:
  - Focus moves to modal when opened
  - Focus is trapped within modal
  - Escape key closes modal
  - Focus returns to trigger element when closed

#### Screen-Specific Tests
- [ ] **Settings Screen**: All toggles, sliders, and select boxes accessible
- [ ] **Bundle Management**: Import modal, switch confirmation modal
- [ ] **Accessibility Screen**: All filters and test results navigable
- [ ] **Play Screen**: Story choices and minigames keyboard accessible
- [ ] **Journal Screen**: Entry navigation and search functionality

### ✅ Screen Reader Testing

#### Tools
- **Windows**: NVDA (free) or JAWS
- **macOS**: VoiceOver (built-in)
- **Mobile**: VoiceOver (iOS) or TalkBack (Android)

#### Core Screen Reader Tests
- [ ] **Page Structure**: 
  - Headings (h1-h6) create logical outline
  - Landmarks (main, nav, aside) properly labeled
  - Lists and list items announced correctly
- [ ] **Content Reading**:
  - All text content is announced
  - Images have appropriate alt text
  - Decorative images are marked aria-hidden
- [ ] **Interactive Elements**:
  - Buttons announce their purpose and state
  - Form labels properly associated with inputs
  - Required fields clearly indicated
  - Error messages announced

#### Advanced Screen Reader Features
- [ ] **Live Regions**: Status updates announced automatically
- [ ] **ARIA Labels**: Complex components have clear descriptions
- [ ] **State Changes**: Loading states, modal opens/closes announced
- [ ] **Progress Indicators**: Completion percentages announced

### ✅ Visual Design & Contrast

#### Color Contrast
- [ ] **Text Contrast**: Minimum 4.5:1 ratio for normal text, 3:1 for large text
- [ ] **Interactive Elements**: Focus indicators have 3:1 contrast
- [ ] **High Contrast Mode**: Interface works in high contrast theme
- [ ] **Custom Themes**: All themes meet contrast requirements

#### Color Usage
- [ ] **No Color-Only Information**: 
  - Success/error states use icons + text
  - Status indicators use shapes/patterns
  - Charts/graphs have labels + patterns
- [ ] **Color Blindness**: Test with deuteranopia, protanopia, tritanopia filters
- [ ] **Links**: Underlined by default, not just colored

#### Text & Typography
- [ ] **Text Scaling**: Content readable at 200% zoom without horizontal scrolling
- [ ] **Text Size Options**: All four text sizes (small, medium, large, extra-large) work
- [ ] **Line Spacing**: Adequate spacing between lines and paragraphs
- [ ] **Content Reflow**: Text reflows properly at different screen sizes

### ✅ Motion & Animation

#### Reduced Motion
- [ ] **System Preference**: Respects `prefers-reduced-motion` setting
- [ ] **App Setting**: "Reduce Motion" toggle works correctly
- [ ] **Essential Motion**: Critical animations still convey information
- [ ] **Alternative Feedback**: Non-motion feedback for reduced motion users

#### Animation Quality
- [ ] **Performance**: Animations don't cause performance issues
- [ ] **Accessibility**: No flashing content that could trigger seizures
- [ ] **Controls**: Users can pause, stop, or hide animations

### ✅ Mobile Accessibility

#### Touch Targets
- [ ] **Size**: All touch targets at least 44×44px
- [ ] **Spacing**: Adequate spacing between touch targets
- [ ] **Responsive**: Touch targets scale appropriately

#### Mobile Screen Readers
- [ ] **iOS VoiceOver**:
  - Swipe navigation works
  - Rotor control functions properly
  - Voice Control compatibility
- [ ] **Android TalkBack**:
  - Explore by touch works
  - Linear navigation functions
  - Reading controls available

#### Orientation
- [ ] **Portrait/Landscape**: Both orientations supported
- [ ] **Content Accessibility**: All content accessible in both orientations

### ✅ Form Accessibility

#### Form Structure
- [ ] **Labels**: All form fields have associated labels
- [ ] **Required Fields**: Clearly marked and announced
- [ ] **Field Groups**: Related fields grouped with fieldsets/legends
- [ ] **Instructions**: Help text properly associated

#### Error Handling
- [ ] **Error Identification**: Errors clearly identified
- [ ] **Error Descriptions**: Specific, helpful error messages
- [ ] **Error Location**: Errors announced and visually located
- [ ] **Error Recovery**: Clear instructions for fixing errors

#### Form Submission
- [ ] **Confirmation**: Success/failure messages announced
- [ ] **Progress**: Multi-step forms show progress
- [ ] **Timeout Warnings**: Users warned of session timeouts

### ✅ Settings & Preferences

#### Accessibility Settings
- [ ] **High Contrast**: Theme switches properly
- [ ] **Text Size**: All sizes apply correctly
- [ ] **Reduce Motion**: Setting takes effect immediately
- [ ] **Screen Reader Mode**: Optimizations apply
- [ ] **Color Blindness**: Filters work correctly

#### Persistence
- [ ] **Settings Save**: Preferences persist across sessions
- [ ] **Cross-Platform**: Settings sync between devices (if applicable)
- [ ] **Reset Function**: Reset to defaults works

### ✅ Content Accessibility

#### Interactive Fiction Specific
- [ ] **Story Navigation**: Choices clearly presented and accessible
- [ ] **Save/Load**: Game state management accessible
- [ ] **Progress Tracking**: Journal and progress accessible
- [ ] **Minigames**: Alternative access for interactive elements

#### Media Content
- [ ] **Images**: Descriptive alt text for story images
- [ ] **Audio**: Captions or transcripts available (if applicable)
- [ ] **Video**: Captions and audio descriptions (if applicable)

## Testing Environments

### Browsers
- [ ] **Chrome/Chromium**: Latest version + Lighthouse audit
- [ ] **Firefox**: Latest version + WAVE extension
- [ ] **Safari**: macOS and iOS versions
- [ ] **Edge**: Windows version

### Devices
- [ ] **Desktop**: Windows, macOS, Linux
- [ ] **Mobile**: iOS (iPhone/iPad), Android phones/tablets
- [ ] **Screen Sizes**: 320px to 1920px+ widths

### Assistive Technologies
- [ ] **Screen Readers**: NVDA, JAWS, VoiceOver, TalkBack
- [ ] **Voice Control**: Dragon NaturallySpeaking, Voice Control (macOS/iOS)
- [ ] **Switch Navigation**: External switch devices
- [ ] **Magnification**: Screen magnifiers and zoom

## Documentation & Reporting

### Test Results Template
```
Test Session: [Date]
Tester: [Name]
Environment: [Browser/Device/AT]
WCAG Level: [A/AA/AAA]

Pass/Fail Summary:
- Keyboard Navigation: [Pass/Fail]
- Screen Reader: [Pass/Fail]
- Visual/Contrast: [Pass/Fail]
- Mobile: [Pass/Fail]
- Forms: [Pass/Fail]

Issues Found:
1. [Issue description]
   - Severity: [Critical/High/Medium/Low]
   - WCAG Criteria: [X.X.X]
   - Steps to reproduce: [Steps]
   - Suggested fix: [Fix]

2. [Next issue...]
```

### Issue Severity Levels
- **Critical**: Prevents access to core functionality
- **High**: Significant barrier to access
- **Medium**: Causes difficulty but workaround exists
- **Low**: Minor inconvenience or enhancement

### WCAG 2.1 Success Criteria Mapping
- **Level A**: Minimum accessibility
- **Level AA**: Standard accessibility (target level)
- **Level AAA**: Enhanced accessibility

## Continuous Testing

### Development Integration
1. **Pre-commit**: Run axe-core tests before commits
2. **CI/CD**: Automated accessibility testing in build pipeline
3. **Regular Audits**: Monthly comprehensive accessibility reviews
4. **User Testing**: Regular testing with actual users with disabilities

### Monitoring
- Track accessibility metrics over time
- Monitor user feedback for accessibility issues
- Stay updated with WCAG guidelines and best practices
- Regular training for development team

## Resources

### Guidelines
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [WebAIM Resources](https://webaim.org/)

### Testing Tools
- [axe-core](https://github.com/dequelabs/axe-core)
- [WAVE](https://wave.webaim.org/)
- [Lighthouse](https://developers.google.com/web/tools/lighthouse)
- [Pa11y](https://pa11y.org/)

### Screen Readers
- [NVDA (Windows)](https://www.nvaccess.org/)
- [VoiceOver (macOS/iOS)](https://www.apple.com/accessibility/voiceover/)
- [TalkBack (Android)](https://support.google.com/accessibility/android/answer/6283677)

---

This checklist should be used for every major release and regularly during development to ensure the MMV Interactive Fiction Player remains accessible to all users.