"""
Recipe for geometric constructions, shapes, and theorems in Manim.
"""

def generate_geometry_code(params: dict, duration_seconds: float = 6.0, aspect_ratio: str = "16:9") -> str:
    title = params.get("title", "Geometric Construction")
    shapes = params.get("shapes", ["circle", "triangle"])
    primary_color = params.get("color", "BLUE")

    frame_setup = """
        config.frame_width = 8.0
        config.frame_height = 14.22
    """ if aspect_ratio == "9:16" else """
        config.frame_width = 14.22
        config.frame_height = 8.0
    """

    return f'''from manim import *

class GeneratedScene(Scene):
    def construct(self):
{frame_setup}
        title = Text("{title}", font_size=36, weight=BOLD).to_edge(UP, buff=0.5)
        self.play(FadeIn(title), run_time=0.8)

        circle = Circle(radius=2.0, color={primary_color}).move_to(ORIGIN)
        square = Square(side_length=3.0, color=GREEN).move_to(ORIGIN)
        triangle = Triangle(color=RED).scale(2.2).move_to(ORIGIN)

        self.play(Create(circle), run_time=1.2)
        self.play(Transform(circle, square), run_time=1.2)
        self.play(Transform(circle, triangle), run_time=1.2)
        self.wait({max(0.5, duration_seconds - 4.4)})
'''
