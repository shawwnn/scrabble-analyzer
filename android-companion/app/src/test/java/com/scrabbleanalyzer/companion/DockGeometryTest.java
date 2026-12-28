package com.scrabbleanalyzer.companion;

import org.junit.Test;
import static org.junit.Assert.*;

public class DockGeometryTest {
    @Test public void edgesRespectInsets() {
        assertEquals(18, DockGeometry.edgeX(true, 400, 56, 10, 12, 8));
        assertEquals(324, DockGeometry.edgeX(false, 400, 56, 10, 12, 8));
    }

    @Test public void verticalPositionRoundTrips() {
        int y = DockGeometry.top(.6f, 900, 56, 24, 32, 8);
        assertEquals(.6f, DockGeometry.fraction(y, 900, 56, 24, 32, 8), .002f);
    }

    @Test public void positionsStayWithinBounds() {
        assertEquals(32, DockGeometry.top(-1f, 900, 56, 24, 32, 8));
        assertEquals(804, DockGeometry.top(2f, 900, 56, 24, 32, 8));
        assertEquals(0f, DockGeometry.fraction(0, 30, 56, 24, 32, 8), 0f);
    }
}
