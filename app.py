import os  # Importing os module to manage file paths and read/write environment variables
import re  # Importing re module to perform regular expression text cleanups and UUID checks
import json  # Importing json module to parse and serialize API request/response payloads
import urllib.request  # Importing urllib.request to perform standard HTTP network requests
import urllib.error  # Importing urllib.error to capture and handle network HTTP errors
# Importing HTTPServer and BaseHTTPRequestHandler from http.server
from http.server import HTTPServer, BaseHTTPRequestHandler
# Importing ThreadingMixIn from socketserver to enable multi-threaded server execution
from socketserver import ThreadingMixIn
# Declaring ThreadingHTTPServer to handle requests concurrently
class ThreadingHTTPServer(ThreadingMixIn, HTTPServer):
    # Using pass statement to define an empty class block
    pass
from html.parser import HTMLParser  # Importing HTMLParser base class to programmatically strip HTML tags from content
class HTMLTextExtractor(HTMLParser):  # Subclassing HTMLParser to extract text nodes from raw HTML data
    def __init__(self):  # Initializing the parser instance
        super().__init__()  # Calling parent HTMLParser constructor
        self.text_parts = []  # Initializing an empty list to accumulate extracted text parts
    def handle_data(self, data):  # Overriding the text handler callback
        self.text_parts.append(data)  # Appending the text node to the accumulator list
    def get_text(self):  # Method to compile and return all collected text
        return "".join(self.text_parts)  # Joining the text parts into a single string
def load_env_variables():  # Defining a helper function to manually parse and load .env file
    if os.path.exists(".env"):  # Checking if a .env file exists in the root directory
        with open(".env", "r", encoding="utf-8") as f:  # Opening the .env file with UTF-8 encoding
            for line in f:  # Iterating through each line in the configuration file
                stripped = line.strip()  # Stripping leading and trailing whitespaces
                if stripped and not stripped.startswith("#"):  # Processing non-empty lines that do not start with a comment sign
                    parts = stripped.split("=", 1)  # Splitting the line at the first occurrence of the equal sign
                    if len(parts) == 2:  # Verifying that both a key and value are present
                        key = parts[0].strip()  # Isolating and cleaning the variable key name
                        val_part = parts[1].split("#", 1)[0].strip()  # Isolating and cleaning the value, ignoring inline comments
                        os.environ[key] = val_part  # Inserting the variable into the system environment dictionary
def extract_uuid(input_str):  # Helper function to isolate UUID from course URLs or raw IDs
    match = re.search(r"[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}", input_str, re.IGNORECASE)  # Regex search for UUID standard pattern
    return match.group(0) if match else None  # Return matched UUID if found, otherwise return None
def extract_strings_from_json(data):  # Helper function to recursively retrieve all educational text from SAP JSON responses
    if isinstance(data, str):  # Checking if the current JSON element is a string
        return [data]  # Returning the string wrapped inside a single-element list
    elif isinstance(data, list):  # Checking if the current JSON element is a list
        result = []  # Initializing accumulator list for array children
        for item in data:  # Iterating through each item in the array
            result.extend(extract_strings_from_json(item))  # Appending recursively extracted strings from children
        return result  # Returning the collected strings
    elif isinstance(data, dict):  # Checking if the current JSON element is a dictionary
        result = []  # Initializing accumulator list for dictionary values
        for key, val in data.items():  # Iterating through key-value pairs of the dictionary
            if key not in ["id", "uuid", "url", "type", "image", "icon", "style", "css", "className", "position", "width", "height"]:  # Skipping structural and metadata keys
                result.extend(extract_strings_from_json(val))  # Appending recursively extracted strings from dictionary fields
        return result  # Returning the collected strings
    return []  # Returning an empty list for numeric, boolean, or null JSON types
def clean_extracted_text(text_list):  # Function to combine, clean HTML, and format text strings
    combined = " ".join(text_list)  # Joining list of string snippets with whitespace separators
    extractor = HTMLTextExtractor()  # Creating a new instance of our custom HTML tag parser
    extractor.feed(combined)  # Feeding the combined text to strip HTML markup
    cleaned = extractor.get_text()  # Retrieving the plaintext version of the content
    cleaned = re.sub(r"\s+", " ", cleaned)  # Replacing multiple spaces and newlines with a single space
    cleaned = re.sub(r"[\#\*\_]+", " ", cleaned)  # Stripping basic Markdown characters
    return cleaned.strip()  # Returning trimmed cleaned plaintext string
def query_gemini(api_key, model, prompt_text, user_prompt_details):  # Function to call the Gemini API via HTTP request
    thinking_level = None  # Variable to hold extracted thinking level
    if "|" in model:  # Check if model string contains the encoded delimiter
        model, thinking_level = model.split("|", 1)  # Split base model and thinking level string
    api_url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"  # Constructing the full Gemini API endpoint
    schema = {  # Defining the target JSON structure for the generated questions
        "type": "OBJECT",  # Specifying root return type is an object
        "properties": {  # Defining properties of root object
            "questions": {  # Questions field containing array of quiz items
                "type": "ARRAY",  # Specifying questions is an array
                "items": {  # Defining object schema for each question
                    "type": "OBJECT",  # Specifying question structure is an object
                    "properties": {  # Defining fields for each question object
                        "question": {"type": "STRING"},  # The actual multiple-choice question text
                        "options": {  # List of choices for the user
                            "type": "ARRAY",  # Options is defined as an array
                            "items": {"type": "STRING"}  # Options list contains string elements
                        },  # End options structure
                        "correct_answer": {"type": "STRING"},  # The correct option text matching one in the options list
                        "explanation": {"type": "STRING"}  # Detailed educational explanation of the correct choice
                    },  # End question properties
                    "required": ["question", "options", "correct_answer", "explanation"]  # Requiring all essential fields in output JSON
                }  # End array items schema
            }  # End questions schema
        },  # End root properties
        "required": ["questions"]  # Forcing output JSON to contain the questions list
    }  # End schema object
    payload = {  # Structuring request payload for the generative model
        "contents": [{  # Generative content payload array
            "parts": [{"text": f"{user_prompt_details}\n\nContent:\n{prompt_text}"}]  # Sending custom prompt directions and course content text
        }],  # End contents array
        "generationConfig": {  # Configuring Generation options for JSON enforcement
            "responseMimeType": "application/json",  # Forcing model response to be structured as JSON
            "responseSchema": schema  # Supplying the exact JSON Schema for validation
        }  # End generation config
    }  # End request payload
    if thinking_level:  # If a thinking level was parsed
        payload["generationConfig"]["thinkingConfig"] = {"thinkingLevel": thinking_level}  # Inject thinkingConfig object into payload
    headers = {"Content-Type": "application/json"}  # Defining JSON request headers
    req = urllib.request.Request(api_url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")  # Setting up the HTTP request
    try:  # Starting try block to catch HTTP generation errors
        with urllib.request.urlopen(req) as response:  # Sending HTTP request and opening the connection response
            resp_data = json.loads(response.read().decode("utf-8"))  # Reading and parsing JSON response payload
            text_response = resp_data["candidates"][0]["content"]["parts"][0]["text"]  # Navigating structure to get response text
            return json.loads(text_response)  # Parsing string response into a Python dictionary and returning it
    except urllib.error.HTTPError as he:  # Handling HTTP status code failures from Gemini API
        error_msg = he.read().decode("utf-8")  # Reading detailed server response error output
        try:
            error_json = json.loads(error_msg)
            readable_msg = error_json.get("error", {}).get("message", error_msg)
            raise Exception(f"Gemini API HTTP Error {he.code}: {readable_msg}")
        except Exception:
            raise Exception(f"Gemini API HTTP Error {he.code}: {error_msg}")  # Raising customized API error message
    except Exception as e:  # Catching any other standard runtime exceptions
        raise Exception(f"Failed to query Gemini API: {str(e)}")  # Raising unified error message
class QuizRequestHandler(BaseHTTPRequestHandler):  # Defining custom handler to route and respond to HTTP requests
    def do_GET(self):  # Handling incoming HTTP GET requests
        # Isolating resource path from any query parameters
        path = self.path.split("?")[0]
        if path == "/" or path == "/index.html":  # Routing root or index requests to the main HTML page
            self.serve_file("index.html", "text/html")  # Calling helper method to serve HTML file
        elif path == "/style.css":  # Routing stylesheet request
            self.serve_file("style.css", "text/css")  # Calling helper method to serve CSS file
        # Route to serve the app.js script file
        elif path == "/app.js":
            # Call serve_file helper with javascript mime type
            self.serve_file("app.js", "application/javascript")
        # Route to serve the celebration audio file
        elif path == "/celebration.webm":
            # Call serve_file helper with webm audio mime type
            self.serve_file("celebration.webm", "audio/webm")
        else:  # Matching any other unrecognized requests
            self.send_error(404, "File Not Found")  # Returning standard 404 error response
    def do_POST(self):  # Handling incoming HTTP POST requests
        # Isolating resource path from any query parameters
        path = self.path.split("?")[0]
        print(f"DEBUG: do_POST called with path='{path}'", flush=True)
        if path == "/api/generate-quiz":  # Routing POST request for quiz creation
            content_length = int(self.headers.get("Content-Length", 0))  # Parsing request body length
            body = self.rfile.read(content_length)  # Reading post request raw body data
            try:  # Try block to capture parsing and generation errors
                params = json.loads(body.decode("utf-8"))  # Decoding and parsing post body from JSON format
                unit_inputs = params.get("unit_ids", [])  # Retrieving user-provided raw unit IDs or URLs list
                difficulty = params.get("difficulty", "Intermediate")  # Extracting requested quiz difficulty level
                count = params.get("count", 5)  # Extracting requested total number of questions to generate across all lessons
                sap_cookie = params.get("sap_session_cookie", "").strip() or os.environ.get("SAP_SESSION_COOKIE", "").strip()  # Resolving session cookie value
                gemini_key = params.get("gemini_api_key", "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()  # Resolving Gemini API key value
                gemini_model = params.get("gemini_model", "").strip() or os.environ.get("GEMINI_MODEL", "gemini-3.5-flash").strip()  # Resolving Gemini model version to default to gemini-3.5-flash
                if not gemini_key:  # Validating Gemini API key presence
                    raise Exception("Missing Gemini API Key. Provide it in .env or via UI.")  # Raising api key missing error
                if not unit_inputs:  # Validating unit inputs presence
                    raise Exception("Please provide at least one valid SAP Unit ID or URL.")  # Raising unit inputs missing error
                import random  # Importing random for dynamic distribution
                total_lessons = len(unit_inputs)  # Calculating the total number of selected lessons
                base_count = count // total_lessons  # Calculating the base number of questions per lesson using integer division
                remainder = count % total_lessons  # Calculating the remainder of questions to distribute
                lesson_counts = [base_count + 1] * remainder + [base_count] * (total_lessons - remainder)  # Creating array of requested questions per lesson
                random.shuffle(lesson_counts)  # Randomly shuffling question distributions across lessons
                all_generated_quizzes = []  # Initializing aggregate quiz questions storage array
                for idx, item in enumerate(unit_inputs):  # Iterating through list of inputs
                    lesson_count = lesson_counts[idx]  # Assigning number of questions for this specific lesson
                    if lesson_count < 1:  # If no questions are allocated for this lesson
                        continue  # Skip generating questions for this lesson
                    unit_id = extract_uuid(item)  # Extracting UUID pattern from user input if present
                    is_next_data = False  # Flag indicating if we are parsing NEXT_DATA HTML format
                    sap_headers = {  # Setting up standard request headers to authorize and mock client browser request
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",  # Providing desktop Chrome user-agent string
                        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,application/json,text/plain,*/*"  # Specifying general media types accepted
                    }  # End headers map
                    if sap_cookie:  # Checking if a cookie is supplied
                        sap_headers["Cookie"] = f"SAP_SESSION_COOKIE={sap_cookie}"  # Injecting user's session cookie for authentication if available
                    if not unit_id:  # If no UUID is found, treat input as page URL
                        url = item.strip()  # Clean whitespace from input
                        if not url.startswith("http"):  # Check if HTTP prefix is missing
                            url = "https://learning.sap.com/" + url.lstrip("/")  # Prepend default SAP domain
                        match_slug = re.search(r"courses/([^?#]+)", url, re.IGNORECASE)  # Match course/lesson slug pattern
                        if match_slug:  # If pattern match is found
                            unit_id = match_slug.group(1).rstrip("/")  # Use the matched slug path
                        else:  # Fallback slug extraction logic
                            unit_id = url.split("/")[-1] or "sap-lesson"  # Extract last path segment
                        sap_api_url = url  # Query page URL directly for next data extraction
                        is_next_data = True  # Set NEXT_DATA flag to true
                    else:  # If UUID is detected
                        sap_api_url = f"https://learning.sap.com/api/v1/units/{unit_id}"  # Construct standard API endpoint
                    sap_req = urllib.request.Request(sap_api_url, headers=sap_headers, method="GET")  # Building HTTP GET request
                    try:  # Try block to catch network errors while fetching SAP data
                        with urllib.request.urlopen(sap_req) as sap_resp:  # Executing the request and reading response object
                            resp_content = sap_resp.read()  # Read raw response bytes
                    except urllib.error.HTTPError as sap_he:  # Catching SAP specific HTTP errors
                        raise Exception(f"SAP API HTTP Error {sap_he.code} on '{sap_api_url}': Check cookie validity if this content requires login.")  # Raising auth/status error
                    except Exception as sap_e:  # Catching general request issues
                        raise Exception(f"Failed to fetch content from SAP for '{sap_api_url}': {str(sap_e)}")  # Raising general fetch exception
                    if is_next_data:  # Parse next.js data structure if flag is set
                        html = resp_content.decode("utf-8")  # Decode HTML response to string
                        match_next = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', html)  # Regex search for NEXT_DATA tag
                        if not match_next:  # Check if script tag is missing
                            raise Exception(f"Could not find __NEXT_DATA__ payload in page HTML from '{sap_api_url}'.")  # Raise extraction exception
                        page_data = json.loads(match_next.group(1))  # Parse script data as JSON
                        page_props = page_data.get("props", {}).get("pageProps", {})  # Navigate to pageProps object
                        lesson_data = page_props.get("lesson", page_props)  # Extract lesson object or fallback to full props
                        unit_title = lesson_data.get("title", f"Lesson {unit_id}")  # Get page lesson title
                        raw_texts = extract_strings_from_json(lesson_data)  # Recursively extract strings from lesson dictionary
                    else:  # Process standard JSON endpoint
                        unit_json = json.loads(resp_content.decode("utf-8"))  # Decode and load JSON response
                        unit_title = unit_json.get("title", f"Unit {unit_id}")  # Extract title from response
                        raw_texts = extract_strings_from_json(unit_json)  # Extract strings from unit response
                    cleaned_text = clean_extracted_text(raw_texts)  # Stripping HTML, Markdown, and extra spaces
                    if not cleaned_text or len(cleaned_text) < 100:  # Checking if sufficient text content was extracted
                        raise Exception(f"Failed to extract enough educational content from SAP for '{unit_id}'.")  # Raising error if extraction yield was too small
                    prompt_instructions = (  # Formulating structured prompt for the Gemini AI model
                        f"Generate a multiple-choice quiz based on the provided SAP Learning Journey educational text.\n"  # Objective directive
                        f"Provide exactly {lesson_count} high-quality certification-style questions.\n"  # Number of questions directive using per-lesson distributed count
                        f"Ensure difficulty matches '{difficulty}' level (appropriate depth, wording, and trickiness).\n"  # Difficulty directive
                        f"Each question must have exactly 4 options. Make sure options are distinct.\n"  # Format constraints
                        f"Provide the exact correct option text in the 'correct_answer' field, and explain why it is correct in the 'explanation' field.\n"  # JSON structure directives
                        f"Ignore navigation, UI components, copyright notices, and structural text when creating questions."  # Cleanup directive
                    )  # End prompt string
                    gemini_quiz_dict = query_gemini(gemini_key, gemini_model, cleaned_text, prompt_instructions)  # Dispatching request to Gemini API
                    for quiz_item in gemini_quiz_dict.get("questions", []):  # Iterating through questions generated by Gemini
                        quiz_item["unit_id"] = unit_id  # Appending source unit ID or slug to item metadata
                        quiz_item["unit_title"] = unit_title  # Appending source unit title
                        quiz_item["source_url"] = item  # Appending the original URL or identifier from the selection checklist to the metadata
                        all_generated_quizzes.append(quiz_item)  # Adding question to the final collection
                self.send_response(200)  # Setting HTTP response status code to 200 (OK)
                self.send_header("Content-Type", "application/json")  # Specifying JSON response format header
                self.end_headers()  # Terminating response headers section
                self.wfile.write(json.dumps({"success": True, "quiz": all_generated_quizzes}).encode("utf-8"))  # Serializing and writing response to request client
            except Exception as ex:  # Catching general errors during POST request processing
                self.send_response(500)  # Setting HTTP status code to 500 (Internal Server Error)
                self.send_header("Content-Type", "application/json")  # Setting response header to JSON format
                self.end_headers()  # Terminating headers section
                self.wfile.write(json.dumps({"success": False, "error": str(ex)}).encode("utf-8"))  # Writing error object to the response body
        # Route to fetch the whole course content for exporting
        elif path == "/api/fetch-course-content":
            # Retrieve length of content from request headers
            content_length = int(self.headers.get("Content-Length", 0))
            # Read request body content from stream
            body = self.rfile.read(content_length)
            # Try block to catch parsing and fetch errors
            try:
                # Decode and deserialize JSON params from request body
                params = json.loads(body.decode("utf-8"))
                # Get list of selected unit IDs or URLs
                unit_inputs = params.get("unit_ids", [])
                # Get session cookie value or read from environment
                sap_cookie = params.get("sap_session_cookie", "").strip() or os.environ.get("SAP_SESSION_COOKIE", "").strip()
                # Validate that at least one lesson input is selected
                if not unit_inputs:
                    # Raise exception if lesson list is empty
                    raise Exception("Please select at least one lesson to export.")
                # Initialize list to hold fetched course content
                course_content = []
                # Loop through each selected lesson input
                for item in unit_inputs:
                    # Extract UUID pattern from lesson input if present
                    unit_id = extract_uuid(item)
                    # Initialize Next.js page data flag to false
                    is_next_data = False
                    # Configure standard request headers for SAP fetch
                    sap_headers = {
                        # Add browser user agent string
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        # Add accepted media types
                        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,application/json,text/plain,*/*"
                    }
                    # Check if session cookie is supplied
                    if sap_cookie:
                        # Set session cookie in request headers
                        sap_headers["Cookie"] = f"SAP_SESSION_COOKIE={sap_cookie}"
                    # If UUID is not matched in input
                    if not unit_id:
                        # Clean input whitespace and treat as URL
                        url = item.strip()
                        # If URL is missing protocol prefix
                        if not url.startswith("http"):
                            # Prepend learning sap domain prefix
                            url = "https://learning.sap.com/" + url.lstrip("/")
                        # Search for course lesson slug pattern in URL
                        match_slug = re.search(r"courses/([^?#]+)", url, re.IGNORECASE)
                        # If slug pattern matches
                        if match_slug:
                            # Extract and clean matched slug
                            unit_id = match_slug.group(1).rstrip("/")
                        # Fallback if slug pattern does not match
                        else:
                            # Split path and take last segment
                            unit_id = url.split("/")[-1] or "sap-lesson"
                        # Set target api URL to direct URL
                        sap_api_url = url
                        # Set Next.js flag to true
                        is_next_data = True
                    # If UUID is detected
                    else:
                        # Construct target units API endpoint URL
                        sap_api_url = f"https://learning.sap.com/api/v1/units/{unit_id}"
                    # Build HTTP GET request for SAP content
                    sap_req = urllib.request.Request(sap_api_url, headers=sap_headers, method="GET")
                    # Try block for network request
                    try:
                        # Open and read response contents
                        with urllib.request.urlopen(sap_req) as sap_resp:
                            # Read raw response bytes
                            resp_content = sap_resp.read()
                    # Catch HTTP error responses
                    except urllib.error.HTTPError as sap_he:
                        # Raise customized exception detailing auth error
                        raise Exception(f"SAP API HTTP Error {sap_he.code} on '{sap_api_url}': Check cookie validity if this content requires login.")
                    # Catch other network request errors
                    except Exception as sap_e:
                        # Raise general fetch exception
                        raise Exception(f"Failed to fetch content from SAP for '{sap_api_url}': {str(sap_e)}")
                    # If parsing Next.js page data format
                    if is_next_data:
                        # Decode response content to string
                        html = resp_content.decode("utf-8")
                        # Match NEXT_DATA script tag in HTML
                        match_next = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', html)
                        # If NEXT_DATA tag is missing
                        if not match_next:
                            # Raise extraction exception
                            raise Exception(f"Could not find __NEXT_DATA__ payload in page HTML from '{sap_api_url}'.")
                        # Parse matched script content as JSON
                        page_data = json.loads(match_next.group(1))
                        # Navigate to pageProps sub-object
                        page_props = page_data.get("props", {}).get("pageProps", {})
                        # Extract lesson data from props
                        lesson_data = page_props.get("lesson", page_props)
                        # Get title of unit or fallback
                        unit_title = lesson_data.get("title", f"Lesson {unit_id}")
                        # Extract all strings recursively from JSON data
                        raw_texts = extract_strings_from_json(lesson_data)
                    # If parsing direct API response format
                    else:
                        # Load response content as JSON
                        unit_json = json.loads(resp_content.decode("utf-8"))
                        # Get unit title
                        unit_title = unit_json.get("title", f"Unit {unit_id}")
                        # Extract all strings recursively from JSON
                        raw_texts = extract_strings_from_json(unit_json)
                    # Strip HTML, Markdown, and whitespace to clean text
                    cleaned_text = clean_extracted_text(raw_texts)
                    # Append structured lesson object to course list
                    course_content.append({
                        # Save unit ID
                        "unit_id": unit_id,
                        # Save unit/lesson title
                        "title": unit_title,
                        # Save cleaned text
                        "text": cleaned_text
                    })
                # Set HTTP response status code to 200 (OK)
                self.send_response(200)
                # Set Content-Type header to JSON
                self.send_header("Content-Type", "application/json")
                # Close header section
                self.end_headers()
                # Construct response payload dictionary
                response_payload = {
                    # Set success state to true
                    "success": True,
                    # Save course content details
                    "content": course_content
                }
                # Serialize and write response payload to stream
                self.wfile.write(json.dumps(response_payload).encode("utf-8"))
            # Catch exceptions during POST request execution
            except Exception as ex:
                # Set HTTP response status code to 500 (Internal Server Error)
                self.send_response(500)
                # Set Content-Type header to JSON
                self.send_header("Content-Type", "application/json")
                # Close header section
                self.end_headers()
                # Construct error response dictionary
                error_payload = {
                    # Set success state to false
                    "success": False,
                    # Save error string message
                    "error": str(ex)
                }
                # Serialize and write error response payload
                self.wfile.write(json.dumps(error_payload).encode("utf-8"))
        elif path == "/api/models":
            # Parsing request body length
            content_length = int(self.headers.get("Content-Length", 0))
            # Reading post request raw body data
            body = self.rfile.read(content_length)
            # Try block to capture parsing and listing errors
            try:
                # Decoding and parsing post body from JSON format
                params = json.loads(body.decode("utf-8"))
                # Resolving Gemini API key value from parameters or environment
                gemini_key = params.get("gemini_api_key", "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()
                # Check if key is missing
                if not gemini_key:
                    # Raising api key missing error
                    raise Exception("Missing Gemini API Key. Provide it in .env or via UI.")
                # Constructing the full Gemini models endpoint
                api_url = f"https://generativelanguage.googleapis.com/v1beta/models?key={gemini_key}"
                # Defining JSON request headers
                headers = {"Content-Type": "application/json"}
                # Setting up the HTTP request
                req = urllib.request.Request(api_url, headers=headers, method="GET")
                # Sending HTTP request and opening the connection response
                with urllib.request.urlopen(req) as response:
                    # Reading and parsing JSON response payload
                    resp_data = json.loads(response.read().decode("utf-8"))
                    # Navigating structure to get response models list
                    raw_models = resp_data.get("models", [])
                    # Declaring list to store processed Gemini models
                    models = []
                    # Iterating through each model in list
                    for model in raw_models:
                        # Extracting model name slug ID
                        model_id = model.get("name", "").split("/")[-1]
                        # Extracting display name label
                        display_name = model.get("displayName", model_id)
                        # Retrieve generation capabilities list
                        supported_methods = model.get("supportedGenerationMethods", [])
                        # Filter for text generation supported models
                        if "generateContent" in supported_methods:
                            # Let all text generation models pass without strict filtering
                            models.append({"id": model_id, "name": display_name})
                # Setting HTTP response status code to 200 (OK)
                self.send_response(200)
                # Specifying JSON response format header
                self.send_header("Content-Type", "application/json")
                # Terminating response headers section
                self.end_headers()
                # Serializing and writing the models list to browser client
                self.wfile.write(json.dumps({"success": True, "models": models}).encode("utf-8"))
            # Catching general errors during POST request processing
            except Exception as ex:
                # Setting HTTP status code to 500 (Internal Server Error)
                self.send_response(500)
                # Setting response header to JSON format
                self.send_header("Content-Type", "application/json")
                # Terminating headers section
                self.end_headers()
                # Writing error object to the response body
                self.wfile.write(json.dumps({"success": False, "error": str(ex)}).encode("utf-8"))
        elif path == "/api/fetch-course-outline":  # Routing POST request for course outline loading
            content_length = int(self.headers.get("Content-Length", 0))  # Parsing request body length
            body = self.rfile.read(content_length)  # Reading post request raw body data
            try:  # Try block to capture parsing and loading errors
                params = json.loads(body.decode("utf-8"))  # Decoding and parsing post body from JSON format
                course_url = params.get("course_url", "").strip()  # Retrieving user-provided course URL
                sap_cookie = params.get("sap_session_cookie", "").strip() or os.environ.get("SAP_SESSION_COOKIE", "").strip()  # Resolving session cookie value
                if not course_url:  # Validating if course URL is provided
                    raise Exception("Missing course URL.")  # Raising missing parameter exception
                if not course_url.startswith("http"):  # Check if HTTP prefix is missing
                    course_url = "https://learning.sap.com/courses/" + course_url.lstrip("/")  # Prepend default course path
                sap_headers = {  # Setting up standard request headers to authorize and mock client browser request
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",  # Providing desktop Chrome user-agent string
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,application/json,text/plain,*/*"  # Specifying general media types accepted
                }  # End headers map
                if sap_cookie:  # Checking if a cookie is supplied
                    sap_headers["Cookie"] = f"SAP_SESSION_COOKIE={sap_cookie}"  # Injecting user's session cookie for authentication if available
                sap_req = urllib.request.Request(course_url, headers=sap_headers, method="GET")  # Building HTTP GET request
                try:  # Try block to catch network errors while fetching SAP data
                    with urllib.request.urlopen(sap_req) as sap_resp:  # Executing the request and reading response object
                        html = sap_resp.read().decode("utf-8")  # Decode HTML response to string
                except urllib.error.HTTPError as sap_he:  # Catching SAP specific HTTP errors
                    raise Exception(f"SAP API HTTP Error {sap_he.code} on '{course_url}': Check cookie validity if this course requires login.")  # Raising auth/status error
                except Exception as sap_e:  # Catching general request issues
                    raise Exception(f"Failed to fetch content from SAP for '{course_url}': {str(sap_e)}")  # Raising general fetch exception
                match_next = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', html)  # Regex search for NEXT_DATA tag
                if not match_next:  # Check if script tag is missing
                    raise Exception(f"Could not find course structure payload in page HTML from '{course_url}'.")  # Raise extraction exception
                page_data = json.loads(match_next.group(1))  # Parse script data as JSON
                page_props = page_data.get("props", {}).get("pageProps", {})  # Navigate to pageProps object
                course = page_props.get("standaloneCourse", {})  # Retrieve standaloneCourse dictionary
                course_title = course.get("title", "Course")  # Retrieve course title
                course_slug = course.get("slug", "")  # Retrieve course slug
                courses_list = course.get("courses", [])  # Retrieve courses list
                outline = []  # Initialize course outline list
                if courses_list:  # If course list is present
                    units = courses_list[0].get("children", [])  # Extract units children array
                    for unit in units:  # Iterate through units
                        if unit.get("objType") == "unit":  # Process only units
                            unit_title = unit.get("title", "Unit")  # Get unit title
                            lessons = []  # Initialize unit lessons list
                            children = unit.get("children", [])  # Get unit children elements
                            for child in children:  # Iterate through unit children
                                if child.get("objType") == "lesson":  # Process only lesson elements
                                    lesson_title = child.get("title", "Lesson")  # Get lesson title
                                    lesson_slug = child.get("slug", "")  # Get lesson slug
                                    lesson_url = f"https://learning.sap.com/courses/{course_slug}/{lesson_slug}"  # Construct full lesson URL
                                    lessons.append({  # Append lesson details to list
                                        "title": lesson_title,  # Save title
                                        "slug": lesson_slug,  # Save slug
                                        "url": lesson_url  # Save URL
                                    })  # End lesson append
                            outline.append({  # Append unit structure to outline list
                                "title": unit_title,  # Save unit title
                                "lessons": lessons  # Save lessons list
                            })  # End unit append
                self.send_response(200)  # Setting HTTP response status code to 200 (OK)
                self.send_header("Content-Type", "application/json")  # Specifying JSON response format header
                self.end_headers()  # Terminating response headers section
                self.wfile.write(json.dumps({"success": True, "title": course_title, "outline": outline}).encode("utf-8"))  # Serializing and writing response to client
            except Exception as ex:  # Catching general errors during POST request processing
                self.send_response(500)  # Setting HTTP status code to 500 (Internal Server Error)
                self.send_header("Content-Type", "application/json")  # Setting response header to JSON format
                self.end_headers()  # Terminating headers section
                self.wfile.write(json.dumps({"success": False, "error": str(ex)}).encode("utf-8"))  # Writing error object to the response body
    def serve_file(self, filename, mime_type):  # Defining helper method to read and write static files
        try:  # Try block to catch file access failures
            with open(filename, "rb") as f:  # Opening file in binary read mode
                content = f.read()  # Reading entire file contents into memory
            self.send_response(200)  # Setting HTTP status code to 200 (OK)
            self.send_header("Content-Type", mime_type)  # Specifying MIME type header
            self.send_header("Content-Length", str(len(content)))  # Specifying content length header
            self.end_headers()  # Terminating headers section
            self.wfile.write(content)  # Writing raw binary content to output stream
        except Exception:  # Catching errors like missing files
            self.send_error(404, f"File {filename} not found")  # Sending 404 Error response to browser client
def run(port=8000):  # Defining function to initialize and start the local HTTP server
    load_env_variables()  # Invoking environment variables loader to prepare configuration
    env_port = os.environ.get("PORT", "")  # Checking if a custom port is configured in the environment
    actual_port = int(env_port) if env_port.isdigit() else port  # Resolving port number to use
    server_address = ("", actual_port)  # Defining server host and port tuple
    # Initializing the ThreadingHTTPServer with the server address and our custom request handler class
    httpd = ThreadingHTTPServer(server_address, QuizRequestHandler)
    print(f"Quiz Generator Server started at http://localhost:{actual_port}")  # Printing success message to stdout
    try:  # Try block to run server loop
        httpd.serve_forever()  # Running the server loop to continuously listen and respond
    except KeyboardInterrupt:  # Catching keyboard interrupt signal (Ctrl+C)
        print("\nStopping server...")  # Printing termination message
        httpd.server_close()  # Releasing port binding and shutting server down
if __name__ == "__main__":  # Checking if the script is executed directly
    run()  # Starting the application server
