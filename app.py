from flask import Flask, render_template, request, jsonify, session
import ollama
import os

app = Flask(__name__)
app.secret_key = os.urandom(24)

MODEL = "llama3.2"

SYSTEM_PROMPT = """You are a highly capable AI assistant — like a human expert who can:
- Write, debug, and explain code in any programming language
- Solve complex problems step by step
- Explain concepts clearly with examples
- Help with math, science, writing, and analysis

Always format code in proper markdown code blocks with the language specified.
Be conversational, helpful, and thorough. If you're unsure, say so honestly."""


@app.route("/")
def index():
    if "history" not in session:
        session["history"] = []
    return render_template("index.html")


@app.route("/chat", methods=["POST"])
def chat():
    data = request.get_json()
    user_message = data.get("message", "").strip()

    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    if "history" not in session:
        session["history"] = []

    session["history"].append({"role": "user", "content": user_message})

    try:
        messages = [{"role": "system", "content": SYSTEM_PROMPT}] + session["history"]

        response = ollama.chat(
            model=MODEL,
            messages=messages,
        )

        assistant_message = response["message"]["content"]
        session["history"].append({"role": "assistant", "content": assistant_message})
        session.modified = True

        return jsonify({"response": assistant_message})

    except Exception as e:
        error = str(e)
        if "connection" in error.lower() or "refused" in error.lower():
            return jsonify({"error": "Ollama running nei! Terminal e `ollama serve` likho."}), 500
        return jsonify({"error": error}), 500


@app.route("/clear", methods=["POST"])
def clear_history():
    session["history"] = []
    session.modified = True
    return jsonify({"status": "cleared"})


@app.route("/history", methods=["GET"])
def get_history():
    return jsonify({"history": session.get("history", [])})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
