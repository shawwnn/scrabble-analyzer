package com.scrabbleanalyzer.companion;

/** Pixel geometry shared by bubble dragging and screen changes. */
final class DockGeometry {
    static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(value, Math.max(min, max)));
    }

    static int edgeX(boolean left, int width, int bubble, int insetLeft, int insetRight, int margin) {
        return left ? insetLeft + margin : Math.max(insetLeft + margin, width - insetRight - margin - bubble);
    }

    static int top(float fraction, int height, int bubble, int insetTop, int insetBottom, int margin) {
        int min = insetTop + margin;
        int max = Math.max(min, height - insetBottom - margin - bubble);
        float safe = Math.max(0f, Math.min(1f, fraction));
        return min + Math.round(safe * (max - min));
    }

    static float fraction(int y, int height, int bubble, int insetTop, int insetBottom, int margin) {
        int min = insetTop + margin;
        int range = height - insetBottom - margin - bubble - min;
        return range <= 0 ? 0f : Math.max(0f, Math.min(1f, (y - min) / (float) range));
    }

    private DockGeometry() {}
}
