import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test56Main: RegisteredTest = {
  id: "test-56-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test56Main;
