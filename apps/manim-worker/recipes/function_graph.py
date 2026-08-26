"""
Recipe for 2D function graphs and animated curves.
Generates valid Manim Community Python code.
"""

def generate_function_graph_code(params: dict, duration_seconds: float = 6.0, aspect_ratio: str = "16:9") -> str:
    title = params.get("title", "Function Graph")
    func_expr = params.get("function", "x**2")
    x_min = params.get("x_min", -3)
    x_max = params.get("x_max", 3)
    y_min = params.get("y_min", -1)
    y_max = params.get("y_max", 9)
    color = params.get("color", "BLUE")
    show_tangent = params.get("show_tangent", False)

    # Frame sizing based on aspect ratio
    frame_setup = """
        config.frame_width = 8.0
        config.frame_height = 14.22
    """ if aspect_ratio == "9:16" else """
        config.frame_width = 14.22
        config.frame_height = 8.0
    """

    code = f'''from manim import *
import numpy as np
import math
from math import *

class GeneratedScene(Scene):
    def construct(self):
        # Configure aspect ratio
{frame_setup}

        # Title
        title = Text("{title}", font_size=36, weight=BOLD).to_edge(UP, buff=0.5)
        self.play(FadeIn(title), run_time=0.8)

        # Coordinate axes
        axes = Axes(
            x_range=[{x_min}, {x_max}, 1],
            y_range=[{y_min}, {y_max}, 2],
            axis_config={{"color": GREY_B, "include_numbers": True}},
            x_length=10 if "{aspect_ratio}" == "16:9" else 6.5,
            y_length=5 if "{aspect_ratio}" == "16:9" else 6.5,
        ).move_to(ORIGIN)

        labels = axes.get_axis_labels(x_label="x", y_label="y")
        self.play(Create(axes), Write(labels), run_time=1.2)

        # Plot function
        def func(x):
            return {func_expr}

        graph = axes.plot(func, color={color}, x_range=[{x_min}, {x_max}])
        self.play(Create(graph), run_time=1.5)
'''

    if show_tangent:
        code += f'''
        # Animated Tangent Line
        x_tracker = ValueTracker({x_min + 0.5})
        tangent_dot = always_redraw(lambda: Dot(axes.c2p(x_tracker.get_value(), func(x_tracker.get_value())), color=YELLOW))
        tangent_line = always_redraw(lambda: TangentLine(
            graph,
            alpha=float(np.clip((x_tracker.get_value() - ({x_min})) / max(0.001, ({x_max}) - ({x_min})), 0.01, 0.99)),
            length=2.5,
            color=YELLOW
        ))
        
        self.play(FadeIn(tangent_dot), Create(tangent_line), run_time=0.8)
        self.play(x_tracker.animate.set_value({x_max - 0.5}), run_time={max(1.0, duration_seconds - 4.5)}, rate_func=smooth)
'''
    else:
        remaining_wait = max(0.5, duration_seconds - 3.5)
        code += f'''
        self.wait({remaining_wait})
'''

    return code
