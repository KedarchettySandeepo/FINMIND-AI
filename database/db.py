
import os
import pymysql

from dotenv import load_dotenv

load_dotenv()


def get_db_connection():
    """Create and return a MySQL database connection."""

    try:
        connection = pymysql.connect(
            host=os.getenv("DB_HOST", "localhost"),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASSWORD"),
            database=os.getenv("DB_NAME", "finmind_db"),
            port=int(os.getenv("DB_PORT", 3306)),
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=False
        )

        return connection

    except pymysql.MySQLError as error:
        print(f"MySQL connection failed: {error}")
        raise


def test_connection():
    """Check whether FINMIND AI can connect to MySQL."""

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute("SELECT DATABASE() AS database_name")
            result = cursor.fetchone()

        print("MySQL connection successful!")
        print("Connected database:", result["database_name"])

        return True

    except pymysql.MySQLError as error:
        print("Database test failed:", error)
        return False

    finally:
        if connection:
            connection.close()


if __name__ == "__main__":
    test_connection()
