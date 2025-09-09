#!/usr/bin/env python3
"""
Simple icon generator for Snake Game
Creates PNG icons of various sizes
"""

from PIL import Image, ImageDraw
import os

def create_icon(size):
    # Create image with black background
    img = Image.new('RGBA', (size, size), (0, 0, 0, 255))
    draw = ImageDraw.Draw(img)
    
    # Calculate grid size
    grid_size = size // 8
    
    # Snake segments (x, y coordinates)
    snake = [
        (1.5, 1.5), (2.5, 1.5), (3.5, 1.5), 
        (4.5, 1.5), (4.5, 2.5), (4.5, 3.5), 
        (5.5, 3.5), (6.5, 3.5)
    ]
    
    # Draw snake
    for i, (x, y) in enumerate(snake):
        color = (0, 204, 0, 255) if i == 0 else (0, 255, 0, 255)  # Head vs body
        x1 = int(x * grid_size)
        y1 = int(y * grid_size)
        x2 = int(x1 + grid_size * 0.8)
        y2 = int(y1 + grid_size * 0.8)
        draw.rectangle([x1, y1, x2, y2], fill=color)
    
    # Draw food
    food_x = int(5.5 * grid_size)
    food_y = int(5.5 * grid_size)
    food_size = int(grid_size * 0.6)
    draw.rectangle([food_x, food_y, food_x + food_size, food_y + food_size], 
                   fill=(255, 0, 0, 255))
    
    return img

def main():
    # Create icons directory
    icons_dir = 'src-tauri/icons'
    os.makedirs(icons_dir, exist_ok=True)
    
    # Generate different sizes
    sizes = [32, 64, 128, 256, 512, 1024]
    
    for size in sizes:
        icon = create_icon(size)
        filename = f'{icons_dir}/{size}x{size}.png'
        icon.save(filename, 'PNG')
        print(f'Created {filename}')
    
    # Create common iOS icon sizes
    ios_sizes = {
        '29x29': 29,
        '40x40': 40,
        '58x58': 58,
        '60x60': 60,
        '80x80': 80,
        '87x87': 87,
        '120x120': 120,
        '152x152': 152,
        '167x167': 167,
        '180x180': 180,
        '1024x1024': 1024
    }
    
    for name, size in ios_sizes.items():
        icon = create_icon(size)
        filename = f'{icons_dir}/ios-{name}.png'
        icon.save(filename, 'PNG')
        print(f'Created {filename}')

if __name__ == '__main__':
    main()